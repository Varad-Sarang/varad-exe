"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { artPath } from "./art-path";
import { artworkPreview } from "./art-preview";
import { categories, categoryLabel, type Artwork } from "./data";
import styles from "./art.module.css";

const TAU = Math.PI * 2;

export default function WorkBrowser({ initialCategory, works, username }: { initialCategory?: string; works: Artwork[]; username?: string }) {
  const validCategory = (value?: string) => categories.some((category) => category.id === value) ? value! : "all";
  const [selectedCategory, setSelectedCategory] = useState(validCategory(initialCategory));
  const [paused, setPaused] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [glassMode, setGlassMode] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [turn, setTurn] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const angleRef = useRef(0);
  const filtered = works.filter((work) => selectedCategory === "all" || work.category === selectedCategory);
  const frames = filtered.map((work, index) => ({ work, index }));

  useEffect(() => {
    const syncFromUrl = () => setSelectedCategory(validCategory(new URLSearchParams(window.location.search).get("category") ?? undefined));
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || frames.length < 2) return;
    const cards = Array.from(stage.querySelectorAll<HTMLElement>("[data-work-orbit-card]"));
    let frameId = 0;
    let previousTime = 0;

    const paint = (time: number) => {
      const width = stage.clientWidth;
      const radius = Math.min(width * .66, 720);
      cards.forEach((card, index) => {
        const angle = angleRef.current + index / cards.length * TAU;
        const side = Math.sin(angle);
        const depth = (Math.cos(angle) + 1) / 2;
        const scale = .46 + depth * depth * .54;
        const stretch = glassMode ? 1 + (1 - depth) * .62 : 1;
        const rearGaussian = Math.pow(1 - depth, 1.7) * (glassMode ? 8 : 1.2);
        const x = side * radius;
        const y = Math.sin(angle * 2) * 8;
        card.style.transform = `translate3d(${x}px, ${y}px, ${depth * 190}px) translate(-50%, -50%) rotateY(${-side * 31}deg) scale3d(${stretch}, 1, ${scale})`;
        card.style.opacity = String(.38 + depth * .62);
        card.style.zIndex = String(Math.round(depth * 100));
        card.style.filter = `blur(${rearGaussian.toFixed(2)}px) saturate(${.62 + depth * .5})`;
        card.style.setProperty("--glass-strength", String(1 - depth));
      });

      if (!paused && !reducedMotion) {
        const elapsed = previousTime ? Math.min(time - previousTime, 50) : 16;
        if (hoveredIndex !== null) {
          const focusedAngle = angleRef.current + hoveredIndex / cards.length * TAU;
          const correction = Math.atan2(Math.sin(-focusedAngle), Math.cos(-focusedAngle));
          if (Math.abs(correction) > .003) {
            // Keep the chosen work pinned at the front until the pointer exits
            // or the user deliberately moves over another card.
            angleRef.current += correction * (1 - Math.exp(-elapsed / 190));
          }
        } else if (previousTime) angleRef.current += elapsed * TAU / 84000;
        frameId = window.requestAnimationFrame(paint);
      }
      previousTime = time;
    };

    paint(0);
    return () => window.cancelAnimationFrame(frameId);
  }, [frames.length, selectedCategory, paused, hoveredIndex, glassMode, reducedMotion, turn]);

  function selectCategory(value: string) {
    setSelectedCategory(value);
    angleRef.current = 0;
    const root = username ? `/${encodeURIComponent(username)}/art/work` : "/art/work";
    window.history.pushState(null, "", value === "all" ? root : `${root}?category=${value}`);
  }

  function turnCarousel(direction: -1 | 1) {
    angleRef.current += direction * TAU / Math.max(1, frames.length);
    setTurn((value) => value + 1);
  }

  return <>
    <nav className={styles.filters} aria-label="Filter works by medium" data-art-reveal>
      {[{ id: "all", label: "All works" }, ...categories].map((category) => <button key={category.id} type="button" aria-pressed={selectedCategory === category.id} onClick={() => selectCategory(category.id)}>{category.label}</button>)}
    </nav>
    <div className={styles.carouselToolbar}>
      <p className={styles.resultLine} aria-live="polite">{String(filtered.length).padStart(2, "0")} {filtered.length === 1 ? "work" : "works"}<span> · Rotating collection</span></p>
      {frames.length > 1 && <div className={styles.carouselControls} aria-label="Work carousel controls">
        <button type="button" aria-label="Rotate works left" onClick={() => turnCarousel(-1)}>←</button>
        <button type="button" aria-pressed={glassMode} onClick={() => setGlassMode((value) => !value)}>{glassMode ? "Lucid glass" : "Clear"}</button>
        <button type="button" aria-pressed={paused} onClick={() => setPaused((value) => !value)}>{reducedMotion ? "Motion reduced" : paused ? "Resume" : "Pause"}</button>
        <button type="button" aria-label="Rotate works right" onClick={() => turnCarousel(1)}>→</button>
      </div>}
    </div>
    {filtered.length ? <div
      ref={stageRef}
      className={styles.workOrbitStage}
      data-effect={glassMode ? "glass" : "clear"}
      role="region"
      aria-label="Rotating artwork collection. Pause motion or use the arrows to turn it."
      onPointerLeave={() => setHoveredIndex(null)}
      onPointerMove={(event) => {
        const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-work-orbit-card]");
        if (target) setHoveredIndex(Number(target.dataset.workIndex));
      }}
      onFocusCapture={(event) => { const card = (event.target as HTMLElement).closest<HTMLElement>("[data-work-orbit-card]"); setHoveredIndex(card ? Number(card.dataset.workIndex) : null); }}
      onBlurCapture={(event) => { const nextTarget = event.relatedTarget; if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) setHoveredIndex(null); }}
    >
      <div className={styles.workOrbitTrack} aria-live="off">
        {frames.map(({ work, index }) => <Link
          key={`${work.slug}-${index}`}
          href={artPath(username, `/work/${work.slug}`)}
          className={styles.workOrbitCard}
          data-work-orbit-card
          data-work-index={index}
          aria-hidden={index >= filtered.length ? true : undefined}
          tabIndex={index >= filtered.length ? -1 : undefined}
          aria-label={index < filtered.length ? `Open ${work.title}, ${categoryLabel(work.category)}` : undefined}
        >
          <span className={styles.workOrbitImage}><Image src={artworkPreview(work.image)} alt="" fill sizes="(max-width: 600px) 160px, (max-width: 1100px) 220px, 280px" priority={index === 0} unoptimized/></span>
          <span className={styles.workOrbitCaption}><span>{categoryLabel(work.category)}{work.year ? ` / ${work.year}` : ""}</span><strong>{work.title}</strong>{work.videoSrc && <i>Video preview</i>}</span>
        </Link>)}
      </div>
      <span className={styles.workOrbitHint} aria-hidden="true">A rotating index · select a work to open</span>
    </div> : <p className={styles.emptyState}>No works in this category yet.</p>}
  </>;
}
