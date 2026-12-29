"use client";

import { useEffect, useRef, useState } from "react";
import { categories, type Artwork } from "./data";
import { ArtCard } from "./art-card";
import styles from "./art.module.css";

export default function WorkBrowser({ initialCategory, works, username }: { initialCategory?: string; works: Artwork[]; username?: string }) {
  const validCategory = (value?: string) =>
    categories.some((category) => category.id === value) ? value! : "all";
  const [selectedCategory, setSelectedCategory] = useState(validCategory(initialCategory));
  const listRef = useRef<HTMLOListElement>(null);
  const filtered = works.filter(
    (work) => selectedCategory === "all" || work.category === selectedCategory,
  );

  useEffect(() => {
    const syncFromUrl = () => {
      setSelectedCategory(validCategory(new URLSearchParams(window.location.search).get("category") ?? undefined));
    };
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (!list || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const items = Array.from(list.children) as HTMLLIElement[];
    list.dataset.scrollReveal = "ready";
    items.forEach((item) => { item.dataset.scrollState = "waiting"; });
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        (entry.target as HTMLLIElement).dataset.scrollState = "visible";
        observer.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [filtered]);

  function selectCategory(value: string) {
    setSelectedCategory(value);
    const root = username ? `/${encodeURIComponent(username)}/art/work` : "/art/work";
    const nextUrl = value === "all" ? root : `${root}?category=${value}`;
    window.history.pushState(null, "", nextUrl);
  }

  return <>
    <nav className={styles.filters} aria-label="Filter works by medium" data-art-reveal>
      {[{ id: "all", label: "All works" }, ...categories].map((category) => (
        <button
          key={category.id}
          type="button"
          aria-pressed={selectedCategory === category.id}
          onClick={() => selectCategory(category.id)}
        >
          {category.label}
        </button>
      ))}
    </nav>
    <p className={styles.resultLine} aria-live="polite">
      {String(filtered.length).padStart(2, "0")} {filtered.length === 1 ? "work" : "works"}
    </p>
    {filtered.length ? (
      <ol ref={listRef} className={styles.projectList}>
        {filtered.map((work) => (
          <li key={work.slug}>
            <ArtCard work={work} layout="project" username={username}/>
          </li>
        ))}
      </ol>
    ) : (
      <p className={styles.emptyState}>No works in this category yet.</p>
    )}
  </>;
}
