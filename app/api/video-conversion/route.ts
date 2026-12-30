import { cookies } from "next/headers";
import { accountForToken } from "@/lib/account-store";
import { normalizeAccountVideo, processVideoConversions, retryConversion } from "@/lib/portfolio-video";

export async function POST(request: Request) {
  const account = await accountForToken((await cookies()).get("varad_session")?.value);
  if (!account) return Response.json({ error: "Sign in first." }, { status: 401 });
  const { id, action } = await request.json() as { id?: string; action?: string };
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Invalid conversion." }, { status: 400 });
  if (action === "normalize") {
    try { await normalizeAccountVideo(account.username, id); }
    catch { return Response.json({ error: "Could not queue video conversion." }, { status: 400 }); }
  } else await retryConversion(account.username, id);
  void processVideoConversions();
  return Response.json({ ok: true });
}
