import "server-only";
import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";
import { S3Client, DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, ListObjectsV2Command, CreateMultipartUploadCommand, UploadPartCommand, CompleteMultipartUploadCommand, AbortMultipartUploadCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import ffmpegPath from "ffmpeg-static";
import { spawn } from "node:child_process";
import { createWriteStream, createReadStream } from "node:fs";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import type { Readable } from "node:stream";

export const videoBucket = "uploads";
export function videoFiles() {
  if (!process.env.AWS_ENDPOINT_URL_S3 || !process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY || !process.env.AWS_REGION) throw new Error("Neon Object Storage is not configured.");
  return new Files({ adapter: neon({ bucket: videoBucket }) });
}

function storageClient() {
  if (!process.env.AWS_ENDPOINT_URL_S3 || !process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY || !process.env.AWS_REGION) throw new Error("Neon Object Storage is not configured.");
  return new S3Client({ endpoint: process.env.AWS_ENDPOINT_URL_S3, region: process.env.AWS_REGION, forcePathStyle: true, credentials: { accessKeyId: process.env.AWS_ACCESS_KEY_ID, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY }, requestChecksumCalculation: "WHEN_REQUIRED" });
}
const connection = process.env.DATABASE_URL;
function connectionString() {
  if (!connection) throw new Error("Database unavailable.");
  const url = new URL(connection);
  if (["prefer", "require", "verify-ca"].includes(url.searchParams.get("sslmode") || "")) url.searchParams.set("sslmode", "verify-full");
  return url.toString();
}
let videoPool: Pool | undefined;
function database() { return videoPool ??= new Pool({ connectionString: connectionString(), max: 3 }); }
async function videoSchema() {
  await database().query(`CREATE TABLE IF NOT EXISTS portfolio_videos (id UUID PRIMARY KEY, file_key TEXT NOT NULL UNIQUE, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', username TEXT NOT NULL REFERENCES portfolio_accounts(username) ON UPDATE CASCADE ON DELETE CASCADE, content_type TEXT NOT NULL, size_bytes BIGINT NOT NULL, uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
}
export const maxVideoBytes = 250 * 1024 * 1024;
async function convertStoredMov(key: string, converted: string) {
  const client = storageClient();
  const dir = await mkdtemp(path.join(tmpdir(), "portfolio-convert-"));
  try {
    const input = path.join(dir, "source.mov");
    const output = path.join(dir, "playback.mp4");
    const source = await client.send(new GetObjectCommand({ Bucket: videoBucket, Key: key }));
    if (!source.Body || !ffmpegPath) throw new Error("Video conversion is unavailable.");
    const executable = ffmpegPath;
    await pipeline(source.Body as Readable, createWriteStream(input));
    await new Promise<void>((resolve, reject) => {
      const child = spawn(executable, ["-nostdin", "-y", "-i", input, "-map", "0:v:0", "-map", "0:a:0?", "-vf", "scale=w='min(1920,iw)':h='min(1080,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2", "-c:v", "libx264", "-threads", "2", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-profile:a", "aac_low", "-ac", "2", "-ar", "48000", "-b:a", "160k", "-movflags", "+faststart", output], { stdio: "ignore" });
      child.on("error", reject);
      child.on("close", code => code === 0 ? resolve() : reject(new Error("MOV conversion failed.")));
    });
    const size = (await stat(output)).size;
    await client.send(new PutObjectCommand({ Bucket: videoBucket, Key: converted, Body: createReadStream(output), ContentLength: size, ContentType: "video/mp4" }));
    return size;
  } finally { await rm(dir, { recursive: true, force: true }); }
}

let conversionSchemaReady: Promise<void> | undefined;
async function ensureConversionSchema() {
  await videoSchema();
  await database().query(`CREATE TABLE IF NOT EXISTS portfolio_video_conversions (
    id UUID PRIMARY KEY, username TEXT NOT NULL, source_key TEXT NOT NULL, output_key TEXT NOT NULL,
    title TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await database().query("ALTER TABLE portfolio_video_conversions ADD COLUMN IF NOT EXISTS cleaned_at TIMESTAMPTZ");
}
function conversionSchema() {
  return conversionSchemaReady ??= ensureConversionSchema().catch(error => {
    conversionSchemaReady = undefined;
    throw error;
  });
}

async function queueConversion(username: string, id: string, source: string, title: string) {
  await conversionSchema();
  await database().query("INSERT INTO portfolio_video_conversions(id,username,source_key,output_key,title) VALUES($1,$2,$3,$4,$5) ON CONFLICT(id) DO UPDATE SET status=CASE WHEN portfolio_video_conversions.status='failed' THEN 'pending' ELSE portfolio_video_conversions.status END,updated_at=now()",
    [id, username, source, `videos/${username}/${id}.mp4`, title]);
  return { url: `/api/video?id=${id}`, status: "processing" };
}

export async function conversionStatus(username: string) {
  await conversionSchema();
  const result = await database().query<{ id: string; title: string; status: string }>(
    "SELECT id,title,status FROM portfolio_video_conversions WHERE username=$1 AND status IN ('pending','processing','failed') ORDER BY updated_at DESC LIMIT 100", [username],
  );
  return result.rows;
}

export async function retryConversion(username: string, id: string) {
  await conversionSchema();
  await database().query("UPDATE portfolio_video_conversions SET status='pending',updated_at=now() WHERE id=$1 AND username=$2 AND status='failed'", [id, username]);
}

let workerRunning = false;

// Keep originals until the registered playback object is verified.
async function cleanConvertedOriginal() {
  const result = await database().query<{ id: string; source_key: string; output_key: string; size_bytes: string }>(`
    SELECT c.id,c.source_key,c.output_key,v.size_bytes
    FROM portfolio_video_conversions c JOIN portfolio_videos v
      ON v.id=c.id AND v.username=c.username AND v.file_key=c.output_key
    WHERE c.status='complete' AND c.cleaned_at IS NULL
      AND c.source_key<>c.output_key AND lower(c.source_key) LIKE '%.mov'
      AND v.content_type='video/mp4'
      AND NOT EXISTS (SELECT 1 FROM portfolio_videos other WHERE other.file_key=c.source_key)
      AND NOT EXISTS (SELECT 1 FROM portfolio_video_conversions other WHERE other.id<>c.id
        AND (other.source_key=c.source_key OR other.output_key=c.source_key))
    ORDER BY c.updated_at LIMIT 1`);
  const row = result.rows[0];
  if (!row) return;
  const client = storageClient();
  const output = await client.send(new HeadObjectCommand({ Bucket: videoBucket, Key: row.output_key }));
  if (!output.ContentLength || output.ContentLength !== Number(row.size_bytes) || output.ContentType !== "video/mp4") return;
  await client.send(new DeleteObjectCommand({ Bucket: videoBucket, Key: row.source_key }));
  await database().query("UPDATE portfolio_video_conversions SET cleaned_at=now() WHERE id=$1", [row.id]);
}

export async function normalizeAccountVideo(username: string, id: string) {
  await conversionSchema();
  const result = await database().query<{ file_key: string; title: string }>(
    "SELECT file_key,title FROM portfolio_videos WHERE id=$1 AND username=$2", [id, username]);
  const video = result.rows[0];
  if (!video) throw new Error("Video not found.");
  const output = `videos/${username}/${id}-${randomUUID()}.mp4`;
  await database().query(`INSERT INTO portfolio_video_conversions(id,username,source_key,output_key,title)
    VALUES($1,$2,$3,$4,$5) ON CONFLICT(id) DO UPDATE SET source_key=EXCLUDED.source_key,
    output_key=EXCLUDED.output_key,status='pending',cleaned_at=NULL,updated_at=now()
    WHERE portfolio_video_conversions.username=EXCLUDED.username AND portfolio_video_conversions.status IN ('complete','failed')`,
    [id, username, video.file_key, output, video.title]);
}
export async function processVideoConversions() {
  if (workerRunning || !process.env.DATABASE_URL || !process.env.AWS_ENDPOINT_URL_S3) return;
  workerRunning = true;
  try {
    await conversionSchema();
    const result = await database().query<{ id: string; username: string; source_key: string; output_key: string; title: string }>(
      `UPDATE portfolio_video_conversions SET status='processing',updated_at=now()
       WHERE id=(SELECT id FROM portfolio_video_conversions WHERE status='pending' OR (status='processing' AND updated_at < now()-interval '30 minutes') ORDER BY updated_at FOR UPDATE SKIP LOCKED LIMIT 1)
       RETURNING id,username,source_key,output_key,title`,
    );
    const job = result.rows[0];
    if (!job) { await cleanConvertedOriginal(); return; }
    try {
      const size = await convertStoredMov(job.source_key, job.output_key);
      const output = await storageClient().send(new HeadObjectCommand({ Bucket: videoBucket, Key: job.output_key }));
      if (size <= 0 || output.ContentLength !== size || output.ContentType !== "video/mp4") throw new Error("Converted video could not be verified.");
      await database().query("INSERT INTO portfolio_videos(id,file_key,title,username,content_type,size_bytes) VALUES($1,$2,$3,$4,'video/mp4',$5) ON CONFLICT(id) DO UPDATE SET file_key=EXCLUDED.file_key,content_type=EXCLUDED.content_type,size_bytes=EXCLUDED.size_bytes WHERE portfolio_videos.username=EXCLUDED.username", [job.id, job.output_key, job.title, job.username, size]);
      await database().query("UPDATE portfolio_video_conversions SET status='complete',updated_at=now() WHERE id=$1", [job.id]);
    } catch {
      await database().query("UPDATE portfolio_video_conversions SET status='failed',updated_at=now() WHERE id=$1", [job.id]);
    }
  } catch { /* Retry database availability on the next interval. */ }
  finally { workerRunning = false; }
}
// Console uploads at the bucket root belong to the portfolio owner.
export async function listConsoleVideos() {
  await conversionSchema();
  const result = await storageClient().send(new ListObjectsV2Command({ Bucket: videoBucket, MaxKeys: 1000 }));
  const registered = await database().query<{ file_key: string }>("SELECT file_key FROM portfolio_videos UNION SELECT source_key FROM portfolio_video_conversions");
  const known = new Set(registered.rows.map(row => row.file_key));
  return (result.Contents || []).filter(item => item.Key && !known.has(item.Key) && (!item.Key.includes("/") || item.Key.startsWith("videos/")) && /\.(mp4|webm|mov)$/i.test(item.Key) && (item.Size || 0) > 0)
    .map(item => ({ key: item.Key!, title: item.Key!.replace(/\.[^.]+$/, ""), size: item.Size || 0, date: item.LastModified?.toISOString() || new Date().toISOString() }));
}

export async function importConsoleVideo(username: string, key: string) {
  if ((key.includes("/") && !key.startsWith(`videos/${username}/`)) || !/\.(mp4|webm|mov)$/i.test(key)) throw new Error("Invalid video.");
  const head = await storageClient().send(new HeadObjectCommand({ Bucket: videoBucket, Key: key }));
  const contentType = key.toLowerCase().endsWith(".mp4") ? "video/mp4" : key.toLowerCase().endsWith(".mov") ? "video/quicktime" : "video/webm";
  if (!head.ContentLength || head.ContentLength > maxVideoBytes) throw new Error("Invalid video size.");
  await videoSchema();
  if (contentType === "video/quicktime") {
    const id = randomUUID();
    return queueConversion(username, id, key, key.replace(/\.[^.]+$/, "").slice(0, 200));
  }
  const id = randomUUID();
  const result = await database().query<{ id: string }>(
    "INSERT INTO portfolio_videos(id,file_key,title,username,content_type,size_bytes) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(file_key) DO UPDATE SET title=portfolio_videos.title WHERE portfolio_videos.username=EXCLUDED.username RETURNING id",
    [id, key, key.replace(/\.[^.]+$/, "").slice(0, 200), username, contentType, head.ContentLength],
  );
  if (!result.rows[0]) throw new Error("Video already belongs to another account.");
  return { url: `/api/video?id=${result.rows[0].id}` };
}
export const videoPartBytes = 6 * 1024 * 1024;

async function uploadSchema() {
  await videoSchema();
  await database().query(`CREATE TABLE IF NOT EXISTS portfolio_video_uploads (
    id UUID PRIMARY KEY, username TEXT NOT NULL, file_key TEXT NOT NULL, upload_id TEXT NOT NULL,
    content_type TEXT NOT NULL, size_bytes BIGINT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
}

export async function startVideoTransfer(username: string, contentType: string, size: number) {
  await uploadSchema();
  const id = randomUUID();
  const key = `videos/${username}/${id}.${contentType === "video/mp4" ? "mp4" : contentType === "video/quicktime" ? "mov" : "webm"}`;
  const result = await storageClient().send(new CreateMultipartUploadCommand({ Bucket: videoBucket, Key: key, ContentType: contentType }));
  if (!result.UploadId) throw new Error("Could not start storage upload.");
  await database().query("INSERT INTO portfolio_video_uploads(id,username,file_key,upload_id,content_type,size_bytes) VALUES($1,$2,$3,$4,$5,$6)", [id, username, key, result.UploadId, contentType, size]);
  return { id, partBytes: videoPartBytes };
}

async function videoTransfer(username: string, id: string) {
  await uploadSchema();
  const result = await database().query<{ file_key: string; upload_id: string; content_type: string; size_bytes: string }>(
    "SELECT file_key,upload_id,content_type,size_bytes FROM portfolio_video_uploads WHERE id=$1 AND username=$2", [id, username],
  );
  if (!result.rows[0]) throw new Error("Upload session expired.");
  return result.rows[0];
}

export async function sendVideoPart(username: string, id: string, part: number, bytes: Buffer) {
  const session = await videoTransfer(username, id);
  const size = Number(session.size_bytes);
  const parts = Math.ceil(size / videoPartBytes);
  const expected = part === parts ? size - (part - 1) * videoPartBytes : videoPartBytes;
  if (!Number.isInteger(part) || part < 1 || part > parts || bytes.length !== expected) throw new Error("Invalid video part.");
  const result = await storageClient().send(new UploadPartCommand({ Bucket: videoBucket, Key: session.file_key, UploadId: session.upload_id, PartNumber: part, Body: bytes }));
  if (!result.ETag) throw new Error("Storage did not confirm the video part.");
  return result.ETag;
}

export async function completeVideoTransfer(username: string, id: string, etags: string[], title: string) {
  const session = await videoTransfer(username, id);
  if (etags.length !== Math.ceil(Number(session.size_bytes) / videoPartBytes) || etags.some(tag => typeof tag !== "string" || !tag)) throw new Error("Missing video parts.");
  await storageClient().send(new CompleteMultipartUploadCommand({
    Bucket: videoBucket, Key: session.file_key, UploadId: session.upload_id,
    MultipartUpload: { Parts: etags.map((ETag, index) => ({ ETag, PartNumber: index + 1 })) },
  }));
  if (session.content_type === "video/quicktime") {
    await queueConversion(username, id, session.file_key, title);
    await database().query("DELETE FROM portfolio_video_uploads WHERE id=$1 AND username=$2", [id, username]);
    return `/api/video?id=${id}`;
  }
  const url = await finishVideo(username, id, session.content_type, title);
  await database().query("DELETE FROM portfolio_video_uploads WHERE id=$1 AND username=$2", [id, username]);
  return url;
}

export async function abortVideoTransfer(username: string, id: string) {
  const session = await videoTransfer(username, id);
  await storageClient().send(new AbortMultipartUploadCommand({ Bucket: videoBucket, Key: session.file_key, UploadId: session.upload_id }));
  await database().query("DELETE FROM portfolio_video_uploads WHERE id=$1 AND username=$2", [id, username]);
}
export async function prepareVideo(username: string, contentType: string) {
  await videoSchema();
  const id = randomUUID();
  const key = `videos/${username}/${id}.${contentType === "video/mp4" ? "mp4" : "webm"}`;
  const upload = await videoFiles().signedUploadUrl(key, { expiresIn: 900, contentType, maxSize: maxVideoBytes });
  return { id, upload };
}
export async function finishVideo(username: string, id: string, contentType: string, title: string) {
  const key = `videos/${username}/${id}.${contentType === "video/mp4" ? "mp4" : "webm"}`;
  const head = await storageClient().send(new HeadObjectCommand({ Bucket: videoBucket, Key: key }));
  if (!head.ContentLength || head.ContentLength > maxVideoBytes || head.ContentType !== contentType) throw new Error("Invalid uploaded video.");
  await videoSchema();
  await database().query("INSERT INTO portfolio_videos(id,file_key,title,username,content_type,size_bytes) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(id) DO NOTHING", [id, key, title, username, contentType, head.ContentLength]);
  return `/api/video?id=${id}`;
}
export async function signedVideo(id: string) {
  await videoSchema();
  const result = await database().query<{ file_key: string }>("SELECT file_key FROM portfolio_videos WHERE id=$1", [id]);
  if (!result.rows[0]) return null;
  return getSignedUrl(storageClient(), new GetObjectCommand({ Bucket: videoBucket, Key: result.rows[0].file_key }), { expiresIn: 3600 });
}

export async function streamVideo(id: string, range?: string) {
  await videoSchema();
  const result = await database().query<{ file_key: string; size_bytes: string }>("SELECT file_key,size_bytes FROM portfolio_videos WHERE id=$1", [id]);
  const video = result.rows[0];
  if (!video) return null;
  const size = Number(video.size_bytes);
  let start = 0;
  let end = size - 1;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (!match[1] && !match[2])) return { invalid: true as const, size };
    if (!match[1]) start = Math.max(0, size - Number(match[2]));
    else {
      start = Number(match[1]);
      if (match[2]) end = Math.min(end, Number(match[2]));
    }
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size) return { invalid: true as const, size };
  }
  const object = await storageClient().send(new GetObjectCommand({
    Bucket: videoBucket, Key: video.file_key, ...(range ? { Range: `bytes=${start}-${end}` } : {}),
  }));
  if (!object.Body) return null;
  return { invalid: false as const, size, start, end, body: object.Body.transformToWebStream(), contentType: object.ContentType || "video/mp4" };
}

export async function listAccountVideos(username: string) {
  await videoSchema();
  const result = await database().query<{ id: string; title: string; size_bytes: string; uploaded_at: Date }>(
    "SELECT id,title,size_bytes,uploaded_at FROM portfolio_videos WHERE username=$1 ORDER BY uploaded_at DESC LIMIT 500", [username],
  );
  return result.rows.map(row => ({
    id: row.id, title: row.title, size: Number(row.size_bytes), date: row.uploaded_at.toISOString(),
    kind: "video" as const, url: `/api/video?id=${row.id}`,
  }));
}

async function imageSchema() {
  await database().query(`CREATE TABLE IF NOT EXISTS portfolio_library_images (
    id UUID PRIMARY KEY, file_key TEXT NOT NULL UNIQUE, preview_key TEXT NOT NULL,
    title TEXT NOT NULL, username TEXT NOT NULL REFERENCES portfolio_accounts(username) ON UPDATE CASCADE ON DELETE CASCADE,
    content_type TEXT NOT NULL, size_bytes BIGINT NOT NULL, uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
}

export async function saveLibraryImage(username: string, file: File, title: string) {
  if (file.size > 12 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Invalid image.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const preview = await sharp(bytes, { limitInputPixels: 64_000_000 }).rotate().resize({ width: 320, height: 440, fit: "inside", withoutEnlargement: true }).webp({ quality: 75 }).toBuffer();
  const id = randomUUID();
  const key = `images/${username}/${id}`;
  const previewKey = `${key}-preview.webp`;
  const client = storageClient();
  await client.send(new PutObjectCommand({ Bucket: videoBucket, Key: key, Body: bytes, ContentType: file.type }));
  await client.send(new PutObjectCommand({ Bucket: videoBucket, Key: previewKey, Body: preview, ContentType: "image/webp" }));
  await imageSchema();
  await database().query("INSERT INTO portfolio_library_images(id,file_key,preview_key,title,username,content_type,size_bytes) VALUES($1,$2,$3,$4,$5,$6,$7)", [id, key, previewKey, title, username, file.type, file.size]);
  return { id, title, size: file.size, date: new Date().toISOString(), kind: "image" as const, url: `/api/library-image?id=${id}` };
}

export async function listLibraryImages(username: string) {
  await imageSchema();
  const result = await database().query<{ id: string; title: string; size_bytes: string; uploaded_at: Date }>(
    "SELECT id,title,size_bytes,uploaded_at FROM portfolio_library_images WHERE username=$1 ORDER BY uploaded_at DESC LIMIT 500", [username],
  );
  return result.rows.map(row => ({ id: row.id, title: row.title, size: Number(row.size_bytes), date: row.uploaded_at.toISOString(), kind: "image" as const, url: `/api/library-image?id=${row.id}` }));
}

export async function signedLibraryImage(id: string, preview: boolean) {
  await imageSchema();
  const result = await database().query<{ file_key: string; preview_key: string }>("SELECT file_key,preview_key FROM portfolio_library_images WHERE id=$1", [id]);
  const row = result.rows[0];
  if (!row) return null;
  return getSignedUrl(storageClient(), new GetObjectCommand({ Bucket: videoBucket, Key: preview ? row.preview_key : row.file_key }), { expiresIn: 3600 });
}
