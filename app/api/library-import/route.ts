import { cookies } from "next/headers";
import { accountForToken, defaultUsername } from "@/lib/account-store";
import { importConsoleVideo, listConsoleVideos, processVideoConversions } from "@/lib/portfolio-video";

async function owner() {
  const account = await accountForToken((await cookies()).get("varad_session")?.value);
  return account && account.username === await defaultUsername() ? account.username : null;
}

export async function GET() {
  try {
    if (!await owner()) return Response.json({ error: "Owner access required." }, { status: 403 });
    return Response.json({ items: await listConsoleVideos() }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return Response.json({ error: "Could not list Neon videos." }, { status: 503 }); }
}

export async function POST(request: Request) {
  try {
    const username = await owner();
    if (!username) return Response.json({ error: "Owner access required." }, { status: 403 });
    const body = await request.json() as { key?: string };
    if (!body.key || body.key.length > 1024) return Response.json({ error: "Choose a video." }, { status: 400 });
    const result = await importConsoleVideo(username, body.key);
    void processVideoConversions();
    return Response.json(result);
  } catch { return Response.json({ error: "The video could not be imported. Check that it still exists in Neon." }, { status: 503 }); }
}
