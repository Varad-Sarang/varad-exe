import { accountForToken, portfolio, savePortfolio } from "@/lib/account-store";
import { cookies } from "next/headers";

const cookieName = "varad_session";
export async function GET(request: Request) {
  const isPublic = new URL(request.url).searchParams.get("public") === "true";
  if (isPublic) return Response.json(await portfolio(true), { headers: { "Cache-Control": "no-store" } });
  const jar = await cookies();
  if (!await accountForToken(jar.get(cookieName)?.value)) return Response.json({ error: "Sign in to access your studio." }, { status: 401 });
  return Response.json(await portfolio(), { headers: { "Cache-Control": "no-store" } });
}
export async function PUT(request: Request) {
  const jar = await cookies();
  if (!await accountForToken(jar.get(cookieName)?.value)) return Response.json({ error: "Sign in to save your portfolio." }, { status: 401 });
  try {
    const { data, publish = false } = await request.json() as { data: unknown; publish?: boolean };
    if (!data || typeof data !== "object" || JSON.stringify(data).length > 5_000_000) return Response.json({ error: "Portfolio data is invalid or too large." }, { status: 413 });
    await savePortfolio(data, publish);
    return Response.json({ saved: true, published: publish });
  } catch { return Response.json({ error: "Could not save the portfolio." }, { status: 400 }); }
}
