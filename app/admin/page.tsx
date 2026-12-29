import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import StudioEditor from "./studio-editor";
import { accountForToken } from "@/lib/account-store";

export const metadata = { title: "Private Studio" };

export default async function AdminPage() {
  const sessionToken = (await cookies()).get("varad_session")?.value;
  let account = null;
  try {
    account = await accountForToken(sessionToken);
  } catch {
    account = null;
  }

  if (!account) redirect("/account");
  return <StudioEditor />;
}
