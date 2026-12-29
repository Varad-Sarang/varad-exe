import { notFound } from "next/navigation";
import { accountExists, portfolio } from "@/lib/account-store";
import { ArtHomePage } from "@/app/art/page";

export default async function UsernameArtHome({ params }: { params: Promise<{ username: string }> }) {
  const username = (await params).username.toLowerCase();
  if (!await accountExists(username) || !await portfolio(username, true)) notFound();
  return <ArtHomePage username={username}/>;
}
