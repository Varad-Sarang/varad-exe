import { cookies } from "next/headers";
import { accountForToken } from "@/lib/account-store";
import { finishVideo, maxVideoBytes, prepareVideo, signedVideo } from "@/lib/portfolio-video";

const types = new Set(["video/mp4", "video/webm"]);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const account = await accountForToken((await cookies()).get("varad_session")?.value);
    if (!account) return Response.json({ error: "Sign in to upload videos." }, { status: 401 });
    const body = await request.json() as { contentType?: string; size?: number; id?: string; title?: string };
    if (!body.contentType || !types.has(body.contentType)) return Response.json({ error: "Choose an MP4 or WebM video." }, { status: 400 });
    if (body.id) {
      if (!uuid.test(body.id)) return Response.json({ error: "Invalid video identifier." }, { status: 400 });
      return Response.json({ url: await finishVideo(account.username, body.id, body.contentType, (body.title || "Artwork video").slice(0, 200)) });
    }
    if (!body.size || body.size > maxVideoBytes) return Response.json({ error: "Choose a video under 250 MB." }, { status: 413 });
    return Response.json(await prepareVideo(account.username, body.contentType));
  } catch { return Response.json({ error: "Video storage is unavailable. Check the Neon storage configuration." }, { status: 503 }); }
}

export async function GET(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("id") || "";
    if (!uuid.test(id)) return new Response("Not found", { status: 404 });
    const url = await signedVideo(id);
    if (!url) return new Response("Not found", { status: 404 });
    if (new URL(request.url).searchParams.get("format") === "json") {
      return Response.json({ url }, { headers: { "Cache-Control": "no-store" } });
    }
    return new Response(null, { status: 307, headers: { Location: url, "Cache-Control": "no-store" } });
  } catch { return new Response("Video unavailable", { status: 503 }); }
}
