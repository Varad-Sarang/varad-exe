import { accountForToken, portfolio, savePortfolio } from "@/lib/account-store";
import { cookies } from "next/headers";

const cookieName = "varad_session";
export async function GET(request: Request) {
  try {
  const url = new URL(request.url);
  const isPublic = url.searchParams.get("public") === "true";
  const requestedUsername = url.searchParams.get("username") || undefined;
  if (isPublic && url.searchParams.get("preview") !== "draft") return Response.json(await portfolio(requestedUsername, true), { headers: { "Cache-Control": "no-store" } });
  const jar = await cookies();
  const account = await accountForToken(jar.get(cookieName)?.value);
  if (!account) return Response.json({ error: "Sign in to access your studio." }, { status: 401 });
  if (isPublic && url.searchParams.get("preview") === "draft" && requestedUsername !== account.username) return Response.json({ error: "You can only preview your own draft at your username link." }, { status: 403 });
  if (requestedUsername && requestedUsername !== account.username) return Response.json({ error: "You can only access your own studio." }, { status: 403 });
  if (isPublic && url.searchParams.get("preview") === "draft") {
    const record = await portfolio(account.username) as { draft?: unknown } | null;
    return Response.json(record?.draft ?? null, { headers: { "Cache-Control": "no-store" } });
  }
  return Response.json(await portfolio(account.username), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Portfolio storage is unavailable. Check DATABASE_URL and your database connection." }, { status: 503 });
  }
}
export async function PUT(request: Request) {
  try {
  const jar = await cookies();
  const account = await accountForToken(jar.get(cookieName)?.value);
  if (!account) return Response.json({ error: "Sign in to save your portfolio." }, { status: 401 });
  try {
    const { data, publish = false } = await request.json() as { data: unknown; publish?: boolean };
    if (!data || typeof data !== "object" || JSON.stringify(data).length > 5_000_000) return Response.json({ error: "Portfolio data is invalid or too large." }, { status: 413 });
    await savePortfolio(account.username, data, publish);
    return Response.json({ saved: true, published: publish });
  } catch { return Response.json({ error: "Could not save the portfolio. Check database availability and try again." }, { status: 503 }); }
  } catch {
    return Response.json({ error: "Portfolio storage is unavailable. Check DATABASE_URL and your database connection." }, { status: 503 });
  }
}
