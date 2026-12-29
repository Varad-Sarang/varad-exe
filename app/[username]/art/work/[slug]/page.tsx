import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { accountExists, portfolio } from "@/lib/account-store";
import { ArtWorkDetailPage } from "@/app/art/work/[slug]/page";
import { getPublishedArtworks } from "@/app/art/public-artworks";

type Props = { params: Promise<{ username: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username: rawUsername, slug } = await params;
  const username = rawUsername.toLowerCase();
  const work = (await getPublishedArtworks(username)).find((item) => item.slug === slug);
  return work ? { title: work.title, description: work.description } : { title: "Work not found" };
}

export default async function UsernameArtWorkDetail({ params }: Props) {
  const { username: rawUsername, slug } = await params;
  const username = rawUsername.toLowerCase();
  if (!await accountExists(username) || !await portfolio(username, true)) notFound();
  if (!(await getPublishedArtworks(username)).some((work) => work.slug === slug)) notFound();
  return <ArtWorkDetailPage slug={slug} username={username}/>;
}
