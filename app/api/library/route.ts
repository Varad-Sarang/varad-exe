import { cookies } from "next/headers";
import { accountForToken, listPortfolioMedia } from "@/lib/account-store";
import { conversionStatus, listAccountVideos, listLibraryImages, processVideoConversions, saveLibraryImage } from "@/lib/portfolio-video";

export async function GET() {
  try {
    const account = await accountForToken((await cookies()).get("varad_session")?.value);
    if (!account) return Response.json({ error: "Sign in to open your library." }, { status: 401 });
    void processVideoConversions();
    const [videos, images, existing, conversions] = await Promise.all([
      listAccountVideos(account.username), listLibraryImages(account.username), listPortfolioMedia(account.username), conversionStatus(account.username),
    ]);
    return Response.json({ items: [...videos, ...images, ...existing].sort((a, b) => b.date.localeCompare(a.date)), conversions }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return Response.json({ error: "Media library is unavailable. Check Neon configuration." }, { status: 503 }); }
}

export async function POST(request: Request) {
  try {
    const account = await accountForToken((await cookies()).get("varad_session")?.value);
    if (!account) return Response.json({ error: "Sign in to upload media." }, { status: 401 });
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || file.size > 12 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) return Response.json({ error: "Choose a JPG, PNG or WebP under 12 MB." }, { status: 400 });
    const title = String(form.get("title") || file.name).slice(0, 200);
    return Response.json({ item: await saveLibraryImage(account.username, file, title) });
  } catch { return Response.json({ error: "Image could not be saved to Neon storage." }, { status: 503 }); }
}
