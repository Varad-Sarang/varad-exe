import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { basename, extname, resolve } from "node:path";
import { Readable } from "node:stream";
import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";
import { Pool } from "pg";

function verifiedConnectionString(value) {
  const url = new URL(value);
  if (["prefer", "require", "verify-ca"].includes(url.searchParams.get("sslmode"))) url.searchParams.set("sslmode", "verify-full");
  return url.toString();
}

const [filename, username, title, ...description] = process.argv.slice(2);
if (!filename || !username || !title) {
  console.error('Usage: node --env-file=.env.local scripts/upload-work-video.mjs <video.mp4> <username> <title> [description]');
  process.exit(1);
}
const types = { ".mp4": "video/mp4", ".webm": "video/webm" };
const extension = extname(filename).toLowerCase();
const contentType = types[extension];
if (!contentType) throw new Error("Choose an MP4 or WebM file.");
if (!process.env.DATABASE_URL || !process.env.AWS_ENDPOINT_URL_S3 || !process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY || !process.env.AWS_REGION) throw new Error("Database and Neon storage environment variables are required.");
const path = resolve(filename);
const info = await stat(path);
if (!info.isFile() || !info.size) throw new Error("Choose a nonempty video file.");
const id = randomUUID();
const key = `videos/${encodeURIComponent(username)}/${id}${extension}`;
const files = new Files({ adapter: neon({ bucket: "uploads" }) });
const pool = new Pool({ connectionString: verifiedConnectionString(process.env.DATABASE_URL) });
try {
  const account = await pool.query("SELECT username FROM portfolio_accounts WHERE username=$1", [username]);
  if (!account.rowCount) throw new Error("The specified portfolio account does not exist.");
  await pool.query(`CREATE TABLE IF NOT EXISTS portfolio_videos (id UUID PRIMARY KEY, file_key TEXT NOT NULL UNIQUE, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', username TEXT NOT NULL REFERENCES portfolio_accounts(username) ON UPDATE CASCADE ON DELETE CASCADE, content_type TEXT NOT NULL, size_bytes BIGINT NOT NULL, uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await files.upload(key, Readable.toWeb(createReadStream(path)), { contentType });
  await pool.query("INSERT INTO portfolio_videos(id,file_key,title,description,username,content_type,size_bytes) VALUES($1,$2,$3,$4,$5,$6,$7)", [id, key, title, description.join(" "), username, contentType, info.size]);
  console.log(JSON.stringify({ id, key, title, filename: basename(path), bytes: info.size }));
} finally {
  await pool.end();
}
