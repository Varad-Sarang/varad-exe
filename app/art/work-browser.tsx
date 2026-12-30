"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { artPath } from "./art-path";
import { artworkPreview } from "./art-preview";
import { categories, categoryLabel, type Artwork } from "./data";
import styles from "./art.module.css";

const views = [
  { id: "shelf", label: "Bookshelf" },
  { id: "drawer", label: "File drawer" },
  { id: "clips", label: "Clipped papers" },
  { id: "pencils", label: "Pencil desk" },
] as const;
type View = typeof views[number]["id"];

export default function WorkBrowser({ initialCategory, works, username }: { initialCategory?: string; works: Artwork[]; username?: string }) {
  const validCategory = (value?: string) => categories.some(category => category.id === value) ? value! : "all";
  const [category, setCategory] = useState(validCategory(initialCategory));
  const [active, setActive] = useState<string | null>(null);
  const [view, setView] = useState<View>("shelf");
  const filtered = works.filter(work => category === "all" || work.category === category);
  const selected = filtered.find(work => work.slug === active) ?? filtered[0];
  const shelves = new Map<string, Artwork[]>();
  for (const work of filtered) {
    const name = work.shelf?.trim() || "Other works";
    shelves.set(name, [...(shelves.get(name) || []), work]);
  }
  const shelfRows = Array.from(shelves.entries()).flatMap(([name, items]) =>
    Array.from({ length: Math.ceil(items.length / 8) }, (_, part) => ({
      name: part ? `${name} · ${part + 1}` : name,
      books: items.slice(part * 8, part * 8 + 8),
    }))
  );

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
    <div className={styles.viewPicker} role="group" aria-label="Choose work display">
      <span>View</span>
      {views.map(option => <button key={option.id} type="button" aria-pressed={view === option.id} onClick={() => { setView(option.id); setActive(null); }}>{option.label}</button>)}
    </div>
    {filtered.length && view === "shelf" ? <div className={styles.bookshelves} aria-label="Artwork bookshelf">
      {shelfRows.map(({ name, books }, shelf) => {
        return <div key={shelf} className={styles.bookshelf}>
          <div className={styles.shelfLabel}><span>{name}</span><span>{books.length} works</span></div>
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
    </div> : filtered.length && view === "drawer" && selected ? <div className={styles.drawerLayout}>
      <div className={styles.fileDrawer} aria-label="Artwork files">
        {filtered.map((work, index) => <button key={work.slug} type="button" className={styles.fileRow} data-selected={selected.slug === work.slug} onMouseEnter={() => setActive(work.slug)} onFocus={() => setActive(work.slug)} onClick={() => setActive(work.slug)} aria-pressed={selected.slug === work.slug}>
          <span className={styles.fileTab} style={{ marginLeft: `${(index % 4) * 19}%` }}><strong>{work.title}</strong><small>{categoryLabel(work.category)}</small></span>
        </button>)}
        <div className={styles.drawerLip} aria-hidden="true"><i /></div>
      </div>
      <Link className={styles.viewCard} href={artPath(username, `/work/${selected.slug}`)}>
        <span className={styles.viewImage}><Image src={artworkPreview(selected.image)} alt="" fill sizes="(max-width: 700px) 90vw, 32vw" unoptimized /></span>
        <strong>{selected.title}</strong><small>{categoryLabel(selected.category)} · Open work ↗</small>
      </Link>
    </div> : filtered.length && view === "clips" ? <div className={styles.clipDesk}>
      {filtered.map((work, index) => <Link key={work.slug} className={styles.clippedPaper} style={{ "--paper-turn": `${index % 3 - 1}deg` } as React.CSSProperties} href={artPath(username, `/work/${work.slug}`)}>
        <span className={styles.paperclip} aria-hidden="true" />
        <span className={styles.clipImage}><Image src={artworkPreview(work.image)} alt="" fill sizes="(max-width: 700px) 45vw, 25vw" unoptimized /></span>
        <strong>{work.title}</strong><small>{categoryLabel(work.category)} ↗</small>
      </Link>)}
    </div> : filtered.length && view === "pencils" && selected ? <div className={styles.pencilLayout}>
      <div className={styles.pencilRack} aria-label="Choose a pencil">
        {filtered.map((work, index) => <button key={work.slug} type="button" className={styles.pencil} data-selected={selected.slug === work.slug} style={{ "--pencil-hue": `${(index * 57 + 26) % 360}`, "--pencil-height": `${190 + index % 4 * 20}px` } as React.CSSProperties}
          onMouseEnter={() => setActive(work.slug)} onFocus={() => setActive(work.slug)} onClick={() => setActive(work.slug)} aria-pressed={selected.slug === work.slug}>
          <span>{work.title}</span>
        </button>)}
      </div>
      <Link key={selected.slug} className={styles.drawnWork} href={artPath(username, `/work/${selected.slug}`)}>
        <span className={styles.drawnImage}><Image src={artworkPreview(selected.image)} alt="" fill sizes="(max-width: 700px) 90vw, 40vw" unoptimized /></span>
        <strong>{selected.title}</strong><small>{categoryLabel(selected.category)} · Open work ↗</small>
      </Link>
    </div> : !filtered.length ? <p className={styles.emptyState}>No works in this category yet.</p> : null}
  </>;
}
