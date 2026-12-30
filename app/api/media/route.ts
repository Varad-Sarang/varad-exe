import { accountForToken, getPortfolioMedia, savePortfolioMedia } from "@/lib/account-store";
import { cookies } from "next/headers";
import sharp from "sharp";

// Bound the in-process cache. Media IDs are immutable, so cached previews remain valid.
const previews = new Map<string, Buffer>();
const maxPreviews = 64;

const cookieName = "varad_session";
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxImageBytes = 12 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const jar = await cookies();
    const account = await accountForToken(jar.get(cookieName)?.value);
    if (!account) return Response.json({ error: "Sign in to upload portfolio images." }, { status: 401 });
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return Response.json({ error: "Choose an image file." }, { status: 400 });
    if (!allowedTypes.has(file.type)) return Response.json({ error: "Use a JPG, PNG, or WebP image." }, { status: 415 });
    if (file.size > maxImageBytes) return Response.json({ error: "This image is too large. Choose an image under 12 MB." }, { status: 413 });
    const id = await savePortfolioMedia(account.username, file.type, Buffer.from(await file.arrayBuffer()));
    return Response.json({ url: `/api/media?username=${encodeURIComponent(account.username)}&id=${id}` });
  } catch {
    return Response.json({ error: "Could not upload this image to portfolio storage." }, { status: 503 });
  }
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const username = url.searchParams.get("username");
    const id = url.searchParams.get("id");
    if (!username || !id) return new Response("Not found", { status: 404 });
    const isPreview = url.searchParams.get("preview") === "1";
    const key = `${username}:${id}`;
    const cached = isPreview ? previews.get(key) : undefined;
    if (cached) return new Response(new Uint8Array(cached), {
      headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
    });
    const media = await getPortfolioMedia(username, id);
    if (!media) return new Response("Not found", { status: 404 });
    if (isPreview) {
      let preview = previews.get(key);
      if (!preview) {
        preview = await sharp(media.bytes, { limitInputPixels: 64_000_000 })
          .rotate()
          .resize({ width: 320, height: 440, fit: "inside", withoutEnlargement: true })
          .webp({ quality: 75 })
          .toBuffer();
        if (previews.size >= maxPreviews) previews.delete(previews.keys().next().value!);
        previews.set(key, preview);
      }
      return new Response(new Uint8Array(preview), {
        headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
      });
    }
    return new Response(new Uint8Array(media.bytes), {
      headers: {
        "Content-Type": media.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Portfolio media is unavailable", { status: 503 });
  }
}
