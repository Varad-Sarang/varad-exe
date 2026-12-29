"use client";

import { useEffect, useRef, useState } from "react";
import { categories, type Artwork } from "./data";
import { ArtCard } from "./art-card";
import styles from "./art.module.css";

export default function WorkBrowser({ initialCategory, works, username }: { initialCategory?: string; works: Artwork[]; username?: string }) {
  const validCategory = (value?: string) =>
    categories.some((category) => category.id === value) ? value! : "all";
  const [selectedCategory, setSelectedCategory] = useState(validCategory(initialCategory));
  const [autoSliding, setAutoSliding] = useState(true);
  const [pointerInside, setPointerInside] = useState(false);
  const [focusInside, setFocusInside] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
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

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(preference.matches);
    updatePreference();
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (!list || !autoSliding || pointerInside || focusInside || reducedMotion || filtered.length < 2) return;
    const timer = window.setInterval(() => {
      if (list.scrollLeft + list.clientWidth >= list.scrollWidth - 12) {
        list.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        const firstItem = list.firstElementChild as HTMLElement | null;
        const gap = Number.parseFloat(getComputedStyle(list).columnGap || "0") || 0;
        list.scrollBy({ left: (firstItem?.getBoundingClientRect().width || list.clientWidth * .7) + gap, behavior: "smooth" });
      }
    }, 4600);
    return () => window.clearInterval(timer);
  }, [autoSliding, pointerInside, focusInside, reducedMotion, filtered.length]);

  function selectCategory(value: string) {
    setSelectedCategory(value);
    listRef.current?.scrollTo({ left: 0, behavior: reducedMotion ? "auto" : "smooth" });
    const root = username ? `/${encodeURIComponent(username)}/art/work` : "/art/work";
    const nextUrl = value === "all" ? root : `${root}?category=${value}`;
    window.history.pushState(null, "", nextUrl);
  }

  function moveCarousel(direction: -1 | 1) {
    const list = listRef.current;
    if (!list) return;
    const firstItem = list.firstElementChild as HTMLElement | null;
    const gap = Number.parseFloat(getComputedStyle(list).columnGap || "0") || 0;
    list.scrollBy({ left: direction * ((firstItem?.getBoundingClientRect().width || list.clientWidth * .75) + gap), behavior: reducedMotion ? "auto" : "smooth" });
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
    <div className={styles.carouselToolbar}>
      <p className={styles.resultLine} aria-live="polite">{String(filtered.length).padStart(2, "0")} {filtered.length === 1 ? "work" : "works"}<span> · Slide to explore</span></p>
      {filtered.length > 1 && <div className={styles.carouselControls} aria-label="Work carousel controls">
        <button type="button" aria-label="Previous works" onClick={() => moveCarousel(-1)}>←</button>
        <button type="button" aria-pressed={!autoSliding} onClick={() => setAutoSliding(value => !value)}>{reducedMotion ? "Motion reduced" : autoSliding ? "Pause" : "Play"}</button>
        <button type="button" aria-label="Next works" onClick={() => moveCarousel(1)}>→</button>
      </div>}
    </div>
    {filtered.length ? (
      <ol
        ref={listRef}
        className={styles.projectList}
        aria-label="Artworks carousel"
        onPointerEnter={() => setPointerInside(true)}
        onPointerLeave={() => setPointerInside(false)}
        onFocusCapture={() => setFocusInside(true)}
        onBlurCapture={event => { const nextTarget = event.relatedTarget; if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) setFocusInside(false); }}
      >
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
