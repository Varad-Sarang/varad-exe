"use client";

import { useState } from "react";
import type { Artwork } from "./data";
import styles from "./art.module.css";

export default function MediaViewer({ work }: { work: Artwork }) {
  const [position, setPosition] = useState(50);
  const [playing, setPlaying] = useState(false);
  if (work.before && work.after) return <div className={styles.compare}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={work.before} alt="Before edit"/>
    <div className={styles.compareAfter} style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={work.after} alt="After edit"/>
    </div>
    <div className={styles.compareLine} style={{ left: `${position}%` }} aria-hidden="true"><span>↔</span></div>
    <input type="range" min="0" max="100" value={position} onChange={(event) => setPosition(Number(event.target.value))} aria-label="Compare before and after"/>
    <span className={styles.beforeLabel}>After</span><span className={styles.afterLabel}>Before</span>
  </div>;
  return <div className={styles.mediaFrame}>
    {playing && work.videoSrc ? <video controls autoPlay playsInline preload="metadata" poster={work.image} aria-label={`${work.title} video preview`} src={work.videoSrc}/> : <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={work.image} alt={work.alt}/>
      {work.videoSrc && <button type="button" className={styles.playButton} onClick={() => setPlaying(true)}>▶ Play video</button>}
      {work.category === "video-edits" && !work.videoSrc && <span className={styles.mediaNote}>Video preview not added</span>}
    </>}
  </div>;
}
