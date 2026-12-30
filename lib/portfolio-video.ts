import "server-only";
import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";
import { S3Client, GetObjectCommand, HeadObjectCommand, PutObjectCommand, ListObjectsV2Command, CreateMultipartUploadCommand, UploadPartCommand, CompleteMultipartUploadCommand, AbortMultipartUploadCommand } from "@aws-sdk/client-s3";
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
// Console uploads at the bucket root belong to the portfolio owner.
export async function listConsoleVideos() {
  const result = await storageClient().send(new ListObjectsV2Command({ Bucket: videoBucket, Delimiter: "/", MaxKeys: 1000 }));
  return (result.Contents || []).filter(item => item.Key && /\.(mp4|webm)$/i.test(item.Key) && (item.Size || 0) > 0)
    .map(item => ({ key: item.Key!, title: item.Key!.replace(/\.[^.]+$/, ""), size: item.Size || 0, date: item.LastModified?.toISOString() || new Date().toISOString() }));
}

export async function importConsoleVideo(username: string, key: string) {
  if (key.includes("/") || !/\.(mp4|webm)$/i.test(key)) throw new Error("Invalid video.");
  const head = await storageClient().send(new HeadObjectCommand({ Bucket: videoBucket, Key: key }));
  const contentType = key.toLowerCase().endsWith(".mp4") ? "video/mp4" : "video/webm";
  if (!head.ContentLength || head.ContentLength > maxVideoBytes) throw new Error("Invalid video size.");
  await videoSchema();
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
    const client = storageClient();
    const dir = await mkdtemp(path.join(tmpdir(), "portfolio-convert-"));
    try {
      const input = path.join(dir, "source.mov");
      const output = path.join(dir, "playback.mp4");
      const source = await client.send(new GetObjectCommand({ Bucket: videoBucket, Key: session.file_key }));
      if (!source.Body || !ffmpegPath) throw new Error("Video conversion is unavailable.");
      const executable = ffmpegPath;
      await pipeline(source.Body as Readable, createWriteStream(input));
      await new Promise<void>((resolve, reject) => {
        const process = spawn(executable, ["-nostdin", "-y", "-i", input, "-map", "0:v:0", "-map", "0:a?", "-vf", "scale=w='min(1920,iw)':h='min(1080,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2", "-c:v", "libx264", "-preset", "fast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", output], { stdio: "ignore" });
        process.on("error", reject);
        process.on("close", code => code === 0 ? resolve() : reject(new Error("MOV conversion failed.")));
      });
      const converted = `videos/${username}/${id}.mp4`;
      const size = (await stat(output)).size;
      await client.send(new PutObjectCommand({ Bucket: videoBucket, Key: converted, Body: createReadStream(output), ContentLength: size, ContentType: "video/mp4" }));
      await videoSchema();
      await database().query("INSERT INTO portfolio_videos(id,file_key,title,username,content_type,size_bytes) VALUES($1,$2,$3,$4,'video/mp4',$5) ON CONFLICT(id) DO NOTHING", [id, converted, title, username, size]);
      await database().query("DELETE FROM portfolio_video_uploads WHERE id=$1 AND username=$2", [id, username]);
      return `/api/video?id=${id}`;
    } finally { await rm(dir, { recursive: true, force: true }); }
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
