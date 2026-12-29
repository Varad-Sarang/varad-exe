import { Suspense } from "react";
import type { Metadata } from "next";
import WorkBrowser from "../work-browser";
import styles from "../art.module.css";

export const metadata: Metadata = { title: "Work", description: "Browse digital art, image edits, motion and posters." };

async function Browser({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  return <WorkBrowser key={category ?? "all"} initialCategory={category}/>;
}

export default function WorkPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  return <section className={styles.workPage} aria-label="Creative work">
    <header className={styles.workIntro} data-art-reveal>
      <h1>Work<span>.</span></h1>
      <p>Art, image edits and motion.</p>
    </header>
    <section className={styles.workContent} aria-label="Works">
      <Suspense fallback={<p className={styles.muted}>Loading works…</p>}><Browser searchParams={searchParams}/></Suspense>
    </section>
  </section>;
}
