import { signedLibraryImage } from "@/lib/portfolio-video";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = params.get("id") || "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return new Response("Not found", { status: 404 });
  try {
    const url = await signedLibraryImage(id, params.get("preview") === "1");
    return url ? new Response(null, { status: 307, headers: { Location: url, "Cache-Control": "no-store" } }) : new Response("Not found", { status: 404 });
  } catch { return new Response("Image unavailable", { status: 503 }); }
}
