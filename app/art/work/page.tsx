import { Suspense } from "react";
import type { Metadata } from "next";
import WorkBrowser from "../work-browser";
import styles from "../art.module.css";
import { getPublishedArtworks } from "../public-artworks";
import { ArtLoading } from "../art-loading";

export const metadata: Metadata = { title: "Work", description: "Browse digital art, image edits, motion and posters." };

async function Browser({ searchParams, username }: { searchParams: Promise<{ category?: string }>; username?: string }) {
  const [{ category }, works] = await Promise.all([searchParams, getPublishedArtworks(username)]);
  return <WorkBrowser key={category ?? "all"} initialCategory={category} works={works} username={username}/>;
}

export function ArtWorkPage({ searchParams, username }: { searchParams: Promise<{ category?: string }>; username?: string }) {
  return <section className={styles.workPage} aria-label="Creative work">
    <header className={styles.workIntro} data-art-reveal>
      <h1>Work<span>.</span></h1>
      <p>Art, image edits and motion.</p>
    </header>
    <section className={styles.workContent} aria-label="Works">
      <Suspense fallback={<ArtLoading/>}><Browser searchParams={searchParams} username={username}/></Suspense>
    </section>
  </section>;
}

export default function WorkPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  return <ArtWorkPage searchParams={searchParams}/>;
}
