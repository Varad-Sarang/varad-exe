"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { type Artwork, categoryLabel } from "./data";
import styles from "./art.module.css";
import { artPath } from "./art-path";

const orbitCopies = 3;
const modes = [
  { id: "ring", label: "Ring", number: "01" },
  { id: "corridor", label: "Corridor", number: "02" },
  { id: "constellation", label: "Constellation", number: "03" },
] as const;
type OrbitMode = (typeof modes)[number]["id"];

export default function OrbitGallery({ works, username }: { works: Artwork[]; username?: string }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const angleRef = useRef(0);
  const dragRef = useRef<{ x: number } | null>(null);
  const [paused, setPaused] = useState(false);
  const [mode, setMode] = useState<OrbitMode>("ring");

  const frames = Array.from({ length: works.length * orbitCopies }, (_, index) => works[index % works.length]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || frames.length === 0) return;
    const cards = Array.from(stage.querySelectorAll<HTMLElement>("[data-orbit-card]"));
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let animationFrame = 0;
    let previousTime = 0;

    const placeCards = (time: number) => {
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      const radiusX = Math.min(width * (mode === "corridor" ? 0.48 : 0.43), mode === "corridor" ? 590 : 510);
      const radiusY = Math.min(height * (mode === "constellation" ? 0.35 : 0.32), 158);
      const progress = angleRef.current / (Math.PI * 2);

      cards.forEach((card, index) => {
        const angle = angleRef.current + (index / cards.length) * Math.PI * 2;
        const sin = Math.sin(angle);
        const cos = Math.cos(angle);
        let x = cos * radiusX;
        let y = sin * radiusY;
        let depth = sin;

        if (mode === "corridor") {
          const track = ((index / cards.length + progress) % 1 + 1) % 1;
          x = (track - 0.5) * width * 1.24;
          depth = Math.cos(track * Math.PI * 2);
          y = Math.sin(track * Math.PI * 2) * Math.min(height * 0.1, 36);
        } else if (mode === "constellation") {
          const starRadius = 0.73 + Math.cos(angle * 3) * 0.16;
          x = cos * radiusX * starRadius;
          y = sin * radiusY * (0.78 + Math.sin(angle * 2) * 0.16);
          depth = Math.sin(angle * 1.35);
        }

        const hovered = card.matches(":hover, :focus-visible");
        const scale = 0.78 + (depth + 1) * 0.11 + (hovered ? 0.08 : 0);
        const z = (depth + 1) * 92;
        card.style.transform = `translate3d(${x}px, ${y}px, ${z}px) translate(-50%, -50%) scale(${scale})`;
        card.style.opacity = String(0.48 + (depth + 1) * 0.26);
        card.style.zIndex = String(Math.round((depth + 1) * 50));
      });

      if (!reduceMotion && !paused && !dragRef.current) {
        if (previousTime) angleRef.current += Math.min(time - previousTime, 48) * (Math.PI * 2 / 68000);
      }
      previousTime = time;
      if (!reduceMotion && !paused) animationFrame = window.requestAnimationFrame(placeCards);
    };

    animationFrame = window.requestAnimationFrame(placeCards);
    return () => window.cancelAnimationFrame(animationFrame);
  }, [frames.length, mode, paused]);

  function startDrag(event: React.PointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("a, button")) return;
    dragRef.current = { x: event.clientX };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return;
    const distance = event.clientX - dragRef.current.x;
    const width = stageRef.current?.clientWidth || 700;
    angleRef.current += distance / width * Math.PI * 2;
    dragRef.current.x = event.clientX;
  }

  function endDrag() {
    dragRef.current = null;
  }

  return <section className={styles.orbitSection} aria-labelledby="orbit-title" data-art-reveal>
    <div className={styles.orbitHeader}>
      <span className={styles.eyebrow}>Art / In motion</span>
      <div className={styles.orbitModes} role="group" aria-label="Artwork arrangement">
        {modes.map((item) => <button
          key={item.id}
          type="button"
          aria-pressed={mode === item.id}
          onClick={() => setMode(item.id)}
        >
          <span>{item.number}</span> {item.label}
        </button>)}
      </div>
      <span className={styles.eyebrow}>{String(frames.length).padStart(2, "0")} frames · {works.length} artworks</span>
    </div>
    <div
      ref={stageRef}
      className={styles.orbitStage}
      data-mode={mode}
      aria-label={`${mode} artwork arrangement. Drag the open area to rotate.`}
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <div className={styles.orbitCenter}>
        <span className={styles.eyebrow}>A rotating index / {modes.find((item) => item.id === mode)?.number}</span>
        <h2 id="orbit-title">Works in<br/><em>{mode === "ring" ? "orbit." : mode === "corridor" ? "motion." : "space."}</em></h2>
        <p>{works.length ? `${works.length} works in the archive` : "Add your first artwork in Studio"}</p>
      </div>
      <div className={styles.orbitFrames}>
        {frames.map((work, index) => (
          <Link
            key={`${work.slug}-${index}`}
          href={artPath(username, `/work/${work.slug}`)}
            className={styles.orbitCard}
            data-orbit-card
            aria-hidden={index >= works.length ? true : undefined}
            tabIndex={index >= works.length ? -1 : undefined}
            aria-label={index < works.length ? `Open ${work.title}, ${categoryLabel(work.category)}` : undefined}
          >
            <span className={styles.orbitImage}>
              <Image src={work.image} alt="" fill sizes="(max-width: 600px) 54px, 88px" />
            </span>
            <span className={styles.orbitCaption}>{categoryLabel(work.category)}</span>
          </Link>
        ))}
      </div>
    </div>
    <div className={styles.orbitFooter}>
      <span className={styles.eyebrow}>Drag to turn · click an artwork to open</span>
      <button type="button" onClick={() => setPaused((value) => !value)} aria-pressed={paused}>
        <span aria-hidden="true">{paused ? "▶" : "Ⅱ"}</span> {paused ? "Resume motion" : "Pause motion"}
      </button>
      <Link href={artPath(username, "/work")} className={styles.eyebrow}>Open all works ↓</Link>
    </div>
  </section>;
}
