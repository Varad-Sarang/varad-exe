"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, type PointerEvent } from "react";
import { type Artwork, categoryLabel } from "./data";
import styles from "./art.module.css";
import { artPath } from "./art-path";
import { artworkPreview } from "./art-preview";

const corridorLimit = 16;
const turnDuration = 68000;
const fullTurn = Math.PI * 2;

export default function OrbitGallery({ works, username }: { works: Artwork[]; username?: string }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const dragRef = useRef<{ x: number } | null>(null);
  const repaintRef = useRef<() => void>(() => {});
  const frames = useMemo(() => [
    ...works.filter((work) => work.featured),
    ...works.filter((work) => !work.featured),
  ].slice(0, corridorLimit), [works]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !frames.length) return;
    const cards = Array.from(stage.querySelectorAll<HTMLElement>("[data-orbit-card]"));
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = stage.clientWidth;
    let height = stage.clientHeight;
    let visible = true;
    let animationFrame = 0;
    let previousTime = 0;

    const paint = () => {
      cards.forEach((card, index) => {
        const track = ((index / cards.length + progressRef.current) % 1 + 1) % 1;
        const angle = track * fullTurn;
        const depth = Math.cos(angle);
        const x = (track - 0.5) * width * 1.24;
        const y = Math.sin(angle) * Math.min(height * 0.1, 36);
        const scale = 0.78 + (depth + 1) * 0.11;
        card.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${scale})`;
        card.style.opacity = String(0.48 + (depth + 1) * 0.26);
        const layer = String(Math.round((depth + 1) * 50));
        if (card.style.zIndex !== layer) card.style.zIndex = layer;
      });
    };
    repaintRef.current = paint;

    const tick = (time: number) => {
      animationFrame = 0;
      if (!visible || document.hidden || motion.matches) return;
      if (previousTime && !dragRef.current) {
        progressRef.current = (progressRef.current + Math.min(time - previousTime, 48) / turnDuration) % 1;
      }
      previousTime = time;
      paint();
      animationFrame = window.requestAnimationFrame(tick);
    };
    const sync = () => {
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      previousTime = 0;
      paint();
      if (visible && !document.hidden && !motion.matches) animationFrame = window.requestAnimationFrame(tick);
    };
    const resize = new ResizeObserver(() => {
      width = stage.clientWidth;
      height = stage.clientHeight;
      paint();
    });
    resize.observe(stage);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    intersection.observe(stage);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    sync();
    return () => {
      window.cancelAnimationFrame(animationFrame);
      resize.disconnect();
      intersection.disconnect();
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
      repaintRef.current = () => {};
    };
  }, [frames]);

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("a, button")) return;
    dragRef.current = { x: event.clientX };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return;
    const distance = event.clientX - dragRef.current.x;
    const width = stageRef.current?.clientWidth || 700;
    progressRef.current = (progressRef.current + distance / width) % 1;
    dragRef.current.x = event.clientX;
    repaintRef.current();
  }

  function endDrag() {
    dragRef.current = null;
  }

  return <section className={styles.orbitSection} aria-labelledby="orbit-title" data-art-reveal>
    <div className={styles.orbitHeader}>
      <span className={styles.eyebrow}>Art / In motion</span>
      <span className={styles.eyebrow}>{frames.length} in corridor · {works.length} in archive</span>
    </div>
    <div
      ref={stageRef}
      className={styles.orbitStage}
      data-mode="corridor"
      aria-label="Corridor artwork arrangement. Drag the open area to rotate."
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
    >
      <div className={styles.orbitCenter}>
        <span className={styles.eyebrow}>A rotating index</span>
        <h2 id="orbit-title">Works in<br/><em>motion.</em></h2>
        <p>{works.length ? `${works.length} works in the archive` : "Add your first artwork in Studio"}</p>
      </div>
      <div className={styles.orbitFrames}>
        {frames.map((work, index) => (
          <Link
            key={`${work.slug}-${index}`}
            href={artPath(username, `/work/${work.slug}`)}
            className={styles.orbitCard}
            data-orbit-card
            aria-label={`Open ${work.title}, ${categoryLabel(work.category)}`}
          >
            <span className={styles.orbitImage}>
              <Image src={artworkPreview(work.image)} alt="" fill sizes="(max-width: 600px) 54px, 88px" unoptimized />
            </span>
            <span className={styles.orbitCaption}>{categoryLabel(work.category)}</span>
          </Link>
        ))}
      </div>
    </div>
    <div className={styles.orbitFooter}>
      <span className={styles.eyebrow}>Drag to turn · click an artwork to open</span>
      <Link href={artPath(username, "/work")} className={styles.eyebrow}>Open all works ↓</Link>
    </div>
  </section>;
}
