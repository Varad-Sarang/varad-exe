import { cookies } from "next/headers";
import { accountForToken } from "@/lib/account-store";
import { abortVideoTransfer, completeVideoTransfer, maxVideoBytes, processVideoConversions, sendVideoPart, startVideoTransfer, videoPartBytes } from "@/lib/portfolio-video";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const account = await accountForToken((await cookies()).get("varad_session")?.value);
    if (!account) return Response.json({ error: "Sign in to upload videos." }, { status: 401 });
    const body = await request.json() as { action?: string; id?: string; size?: number; contentType?: string; etags?: string[]; title?: string };
    if (body.action === "start") {
      if (!body.size || !Number.isSafeInteger(body.size) || body.size < 1 || body.size > maxVideoBytes || !["video/mp4", "video/webm", "video/quicktime"].includes(body.contentType || "")) return Response.json({ error: "Choose an MP4, WebM or MOV under 250 MB." }, { status: 400 });
      return Response.json(await startVideoTransfer(account.username, body.contentType!, body.size));
    }
    if (!body.id || !uuid.test(body.id)) return Response.json({ error: "Invalid upload session." }, { status: 400 });
    if (body.action === "abort") { await abortVideoTransfer(account.username, body.id); return Response.json({ ok: true }); }
    if (body.action !== "complete" || !Array.isArray(body.etags)) return Response.json({ error: "Invalid upload request." }, { status: 400 });
    const url = await completeVideoTransfer(account.username, body.id, body.etags, (body.title || "Artwork video").slice(0, 200));
    void processVideoConversions();
    return Response.json({ url });
  } catch { return Response.json({ error: "Neon could not finish the upload. Check storage configuration and retry." }, { status: 503 }); }
}

export async function PUT(request: Request) {
  try {
    const account = await accountForToken((await cookies()).get("varad_session")?.value);
    if (!account) return Response.json({ error: "Sign in to upload videos." }, { status: 401 });
    const params = new URL(request.url).searchParams;
    const id = params.get("id") || "";
    const part = Number(params.get("part"));
    if (!uuid.test(id) || !Number.isInteger(part) || part < 1 || part > Math.ceil(maxVideoBytes / videoPartBytes)) return Response.json({ error: "Invalid upload part." }, { status: 400 });
    const length = Number(request.headers.get("content-length"));
    if (!length || length > videoPartBytes) return Response.json({ error: "Invalid part size." }, { status: 413 });
    const bytes = Buffer.from(await request.arrayBuffer());
    const etag = await sendVideoPart(account.username, id, part, bytes);
    return Response.json({ etag });
  } catch { return Response.json({ error: "Neon could not store this video part." }, { status: 503 }); }
}
