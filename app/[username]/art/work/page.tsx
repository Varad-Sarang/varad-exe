import { notFound } from "next/navigation";
import { accountExists, portfolio } from "@/lib/account-store";
import { ArtWorkPage } from "@/app/art/work/page";

export default async function UsernameArtWork({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ category?: string }>;
}) {
  const username = (await params).username.toLowerCase();
  if (!await accountExists(username) || !await portfolio(username, true)) notFound();
  return <ArtWorkPage searchParams={searchParams} username={username}/>;
}
