import { accountForToken, deleteAccount, login, logout, register } from "@/lib/account-store";
import { cookies } from "next/headers";

const cookieName = "varad_session";
export async function GET() {
  try {
    const jar = await cookies();
    const account = await accountForToken(jar.get(cookieName)?.value);
    return Response.json({ authenticated: Boolean(account), email: account?.email, username: account?.username });
  } catch {
    return Response.json({ error: "Account storage is unavailable. Configure DATABASE_URL for the deployed site." }, { status: 503 });
  }
}
export async function POST(request: Request) {
  try {
    const body = await request.json() as { action?: string; mode?: "register" | "login"; username?: string; identifier?: string; email?: string; password?: string };
    if (body.action === "logout") {
      const jar = await cookies();
      await logout(jar.get(cookieName)?.value);
      return Response.json({ loggedOut: true }, { headers: { "Set-Cookie": `${cookieName}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0` } });
    }
    const { mode, username, identifier, email, password } = body;
    if (!mode || !password) throw new Error("Enter your account details.");
    const result = mode === "register" ? await register(username || "", email || "", password) : await login(identifier || email || "", password);
    const response = Response.json({ email: result.email, username: result.username, portfolioUrl: `/${result.username}` });
    response.headers.append("Set-Cookie", `${cookieName}=${result.token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=2592000${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create your account.";
    const unavailable = message.includes("storage is not configured") || Boolean(process.env.RENDER && (error as { code?: string }).code);
    return Response.json({ error: unavailable ? "Account storage is unavailable. Set DATABASE_URL to your Render Postgres database and redeploy." : message }, { status: unavailable ? 503 : 400 });
  }
}
export async function DELETE(request: Request) {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  try {
    const body = await request.json() as { confirmation?: string };
    const account = await accountForToken(token);
    if (!account) throw new Error("Your session has expired. Sign in again.");
    if (body?.confirmation !== account.username) return Response.json({ error: "Enter your username to confirm account deletion." }, { status: 400 });
    await deleteAccount(token);
    return Response.json({ deleted: true }, { headers: { "Set-Cookie": `${cookieName}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0` } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete this account.";
    return Response.json({ error: message }, { status: 400 });
  }
}
