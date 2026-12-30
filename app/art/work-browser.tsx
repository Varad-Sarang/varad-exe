"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { artPath } from "./art-path";
import { artworkPreview } from "./art-preview";
import { categories, categoryLabel, type Artwork } from "./data";
import styles from "./art.module.css";

export default function WorkBrowser({ initialCategory, works, username }: { initialCategory?: string; works: Artwork[]; username?: string }) {
  const validCategory = (value?: string) => categories.some(category => category.id === value) ? value! : "all";
  const [category, setCategory] = useState(validCategory(initialCategory));
  const filtered = works.filter(work => category === "all" || work.category === category);

  useEffect(() => {
    const sync = () => setCategory(validCategory(new URLSearchParams(window.location.search).get("category") || undefined));
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  function select(value: string) {
    setCategory(value);
    const root = artPath(username, "/work");
    window.history.pushState(null, "", value === "all" ? root : `${root}?category=${value}`);
  }

  return <>
    <nav className={styles.filters} aria-label="Filter works by medium">
      {[{ id: "all", label: "All works" }, ...categories].map(item => <button key={item.id} type="button" aria-pressed={category === item.id} onClick={() => select(item.id)}>{item.label}</button>)}
    </nav>
    <p className={styles.resultLine} aria-live="polite">{filtered.length} {filtered.length === 1 ? "work" : "works"}</p>
    {filtered.length ? <div className={styles.visionBoard}>
      {filtered.map((work, index) => <Link key={work.slug} href={artPath(username, `/work/${work.slug}`)} className={styles.visionTile} data-size={index % 7} aria-label={`Open ${work.title}, ${categoryLabel(work.category)}`}>
        <div className={styles.visionImage}>
          <Image src={artworkPreview(work.image)} alt="" fill sizes="(max-width: 600px) 45vw, (max-width: 1000px) 32vw, 24vw" unoptimized/>
        </div>
        <div className={styles.visionCaption}><strong>{work.title}</strong><span>{categoryLabel(work.category)}{work.videoSrc ? " · Video" : ""}</span></div>
      </Link>)}
    </div> : <p className={styles.emptyState}>No works in this category yet.</p>}
  </>;
}
