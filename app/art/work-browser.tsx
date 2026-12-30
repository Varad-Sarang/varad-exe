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
  const [active, setActive] = useState<string | null>(null);
  const filtered = works.filter(work => category === "all" || work.category === category);

  useEffect(() => {
    const sync = () => setCategory(validCategory(new URLSearchParams(window.location.search).get("category") || undefined));
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  function select(value: string) {
    setCategory(value);
    setActive(null);
    const root = artPath(username, "/work");
    window.history.pushState(null, "", value === "all" ? root : `${root}?category=${value}`);
  }

  return <>
    <nav className={styles.filters} aria-label="Filter works by medium">
      {[{ id: "all", label: "All works" }, ...categories].map(item => <button key={item.id} type="button" aria-pressed={category === item.id} onClick={() => select(item.id)}>{item.label}</button>)}
    </nav>
    <p className={styles.resultLine} aria-live="polite">{filtered.length} {filtered.length === 1 ? "work" : "works"}</p>
    {filtered.length ? <div className={styles.bookshelves} aria-label="Artwork bookshelf">
      {Array.from({ length: Math.ceil(filtered.length / 8) }, (_, shelf) => {
        const books = filtered.slice(shelf * 8, shelf * 8 + 8);
        return <div key={shelf} className={styles.bookshelf}>
          <div className={styles.shelfLabel}><span>Collection {String(shelf + 1).padStart(2, "0")}</span><span>{books.length} works</span></div>
          <div className={styles.shelfBooks} onMouseLeave={() => setActive(null)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setActive(null); }}>
            {books.map((work, index) => <div key={work.slug} className={styles.bookSlot} data-active={active === work.slug} data-tone={index % 8}>
              <button type="button" className={styles.bookSpine} aria-label={`Preview ${work.title}`} aria-pressed={active === work.slug}
                onMouseEnter={() => setActive(work.slug)} onFocus={() => setActive(work.slug)} onClick={() => setActive(work.slug)}>
                <span className={styles.spineNumber}>{String(shelf * 8 + index + 1).padStart(2, "0")}</span>
                <span className={styles.spineTitle}>{work.title}</span>
              </button>
              <Link className={styles.bookCover} href={artPath(username, `/work/${work.slug}`)} aria-label={`Open ${work.title}, ${categoryLabel(work.category)}`} tabIndex={active === work.slug ? 0 : -1} aria-hidden={active !== work.slug}>
                <span className={styles.bookArt}><Image src={artworkPreview(work.image)} alt="" fill sizes="220px" unoptimized/></span>
                <span className={styles.bookTitle}>{work.title}</span>
                <span className={styles.bookMeta}>{categoryLabel(work.category)} ↗</span>
              </Link>
            </div>)}
          </div>
        </div>;
      })}
      <p className={styles.shelfHint}>Hover or tap a spine to preview · Select the cover to open</p>
    </div> : <p className={styles.emptyState}>No works in this category yet.</p>}
  </>;
}
