import type { Metadata } from "next";
import { ArtShell } from "@/app/art/layout";

export const metadata: Metadata = {
  title: { default: "Art archive", template: "%s | Art archive" },
  description: "A personal collection of art, edits, motion and posters.",
};

export default async function UsernameArtLayout({
  children,
  params,
}: LayoutProps<"/[username]/art">) {
  const { username } = await params;
  return <ArtShell username={username.toLowerCase()}>{children}</ArtShell>;
}
