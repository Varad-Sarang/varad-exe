import { accountForToken, login, logout, register } from "@/lib/account-store";
import { cookies } from "next/headers";

const cookieName = "varad_session";
export async function GET() {
  const jar = await cookies();
  const email = await accountForToken(jar.get(cookieName)?.value);
  return Response.json({ authenticated: Boolean(email), email });
}
export async function POST(request: Request) {
  try {
    const { mode, email, password } = await request.json() as { mode: "register" | "login"; email: string; password: string };
    const result = mode === "register" ? await register(email, password) : await login(email, password);
    const response = Response.json({ email: result.email });
    response.headers.append("Set-Cookie", `${cookieName}=${result.token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=2592000${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
    return response;
  } catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Could not create your account." }, { status: 400 }); }
}
export async function DELETE() {
  const jar = await cookies();
  await logout(jar.get(cookieName)?.value);
  return new Response(null, { status: 204, headers: { "Set-Cookie": `${cookieName}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0` } });
}
