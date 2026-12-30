import "server-only";
import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";
import { S3Client, GetObjectCommand, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";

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
