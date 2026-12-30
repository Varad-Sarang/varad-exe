"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { artPath } from "./art-path";
import { artworkPreview } from "./art-preview";
import { categoryLabel, type Artwork } from "./data";
import styles from "./art.module.css";

const regions = [
  { name: "Ocean", color: "#4489b8", path: "M38 100 L70 77 106 80 127 55 168 64 181 84 163 105 174 125 149 142 139 163 120 149 102 123 72 119 56 132Z M174 60 L191 43 220 49 212 72 191 82Z" },
  { name: "Forest", color: "#61975b", path: "M320 90 L339 70 363 72 377 56 407 70 420 91 405 106 385 102 377 124 354 115 340 131 320 115Z" },
  { name: "Earth", color: "#b67b45", path: "M147 161 L174 149 202 165 216 190 205 214 190 234 182 263 165 289 160 260 148 230 153 200 138 181Z" },
  { name: "Ember", color: "#c65541", path: "M323 133 L349 119 383 126 402 149 393 178 375 194 362 227 341 216 325 188 313 160Z" },
  { name: "Violet", color: "#8965b3", path: "M405 76 L436 55 470 63 497 47 535 62 568 57 606 81 646 76 678 101 657 121 620 123 600 147 573 144 549 164 524 141 507 155 485 124 456 118 437 102 413 105Z M535 170 L554 177 565 199 547 190Z" },
  { name: "Neutral", color: "#a4a09a", path: "M577 229 L608 210 637 216 659 239 650 259 621 264 597 252 578 260Z M673 267 L684 262 680 282 669 287Z" },
];
const anchors = [[125, 102], [370, 91], [186, 220], [355, 168], [542, 100], [620, 240]];
const islets = [
  "M224 78 l13 -8 12 6 -7 12 -14 2Z M252 98 l9 -5 7 7 -8 8Z",
  "M286 106 l13 -10 10 8 -7 13 -13 1Z M302 74 l8 -6 7 8 -9 6Z",
  "M206 139 l14 -8 13 7 -9 10 -14 2Z M189 151 l7 -8 8 5 -5 9Z",
  "M288 161 l12 -9 10 5 -3 13 -14 4Z M302 188 l8 -5 7 8 -11 7Z",
  "M426 103 l12 -9 10 5 -5 13 -12 4Z M467 145 l11 -6 9 8 -8 9Z",
  "M479 218 l14 -8 12 8 -8 12 -14 2Z M516 229 l8 -5 8 7 -9 8Z",
];

function regionFor(r: number, g: number, b: number) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
  if (delta < 25 || max < 45) return 5;
  let hue = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  hue = (hue * 60 + 360) % 360;
  return hue < 20 || hue >= 345 ? 3 : hue < 65 ? 2 : hue < 165 ? 1 : hue < 250 ? 0 : 4;
}

export default function ColorAtlas({ works, username }: { works: Artwork[]; username?: string }) {
  const [colors, setColors] = useState<Record<string, number>>({});
  const [region, setRegion] = useState<number | null>(null);
  useEffect(() => {
    let cancelled = false;
    // Sample small previews only, in batches to avoid loading the entire archive at once.
    async function sample() {
      for (let start = 0; start < works.length && !cancelled; start += 6) {
        const results = await Promise.all(works.slice(start, start + 6).map(work => new Promise<[string, number] | null>(resolve => {
          const img = new window.Image();
          img.crossOrigin = "anonymous";
          const timeout = window.setTimeout(() => resolve(null), 8000);
          img.onerror = () => { window.clearTimeout(timeout); resolve(null); };
          img.onload = () => {
            window.clearTimeout(timeout);
            try {
              const canvas = document.createElement("canvas");
              canvas.width = canvas.height = 24;
              const ctx = canvas.getContext("2d", { willReadFrequently: true });
              if (!ctx) return resolve(null);
              ctx.drawImage(img, 0, 0, 24, 24);
              const pixels = ctx.getImageData(0, 0, 24, 24).data;
              const votes = Array<number>(6).fill(0);
              for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 3] > 100) votes[regionFor(pixels[i], pixels[i + 1], pixels[i + 2])]++;
              resolve([work.slug, votes.indexOf(Math.max(...votes))]);
            } catch { resolve(null); }
          };
          img.src = artworkPreview(work.image);
        })));
        if (!cancelled) setColors(previous => ({ ...previous, ...Object.fromEntries(results.filter((item): item is [string, number] => item !== null)) }));
      }
    }
    void sample();
    return () => { cancelled = true; };
  }, [works]);
  const assigned = works.filter(work => colors[work.slug] !== undefined);
  const visible = region === null ? assigned : assigned.filter(work => colors[work.slug] === region);
  return <section className={styles.atlas}>
    <div className={styles.atlasMap}>
      <svg viewBox="24 38 680 270" aria-hidden="true">
        <defs><pattern id="atlasGrid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#a6c4c0" strokeOpacity=".18" strokeWidth="1"/></pattern></defs>
        <rect width="740" height="370" fill="url(#atlasGrid)"/>
        {regions.map((item, index) => <path key={item.name} d={item.path} transform={`translate(${anchors[index][0]} ${anchors[index][1]}) scale(1.12) translate(${-anchors[index][0]} ${-anchors[index][1]})`} fill={item.color} opacity={region === null || region === index ? .9 : .35} stroke="#d7e3de" strokeWidth="2" />)}
        {regions.map((item, index) => <path key={item.name} d={islets[index]} fill={item.color} opacity={region === null || region === index ? .9 : .35} stroke="#d7e3de" strokeWidth="1.5" />)}
        <path className={styles.atlasRoute} d="M125 102 Q230 48 370 91 T542 100 Q590 130 620 240 Q430 320 186 220 L355 168 370 91" fill="none" stroke="#e5eee7" strokeDasharray="5 6" opacity=".6"/>
        <g className={styles.atlasTraveller} aria-hidden="true">
          <circle r="5" fill="#f7edac" stroke="#16282c" strokeWidth="2"/>
          <animateMotion dur="18s" repeatCount="indefinite" path="M125 102 Q230 48 370 91 T542 100 Q590 130 620 240 Q430 320 186 220 L355 168 370 91"/>
        </g>
        {regions.map((item, index) => {
          const count = assigned.filter(work => colors[work.slug] === index).length;
          const [x, y] = anchors[index];
          return count ? <g key={item.name} className={styles.atlasMarker} opacity={region === null || region === index ? 1 : .35} onClick={() => setRegion(region === index ? null : index)} style={{ cursor: "pointer" }}>
            <circle className={styles.markerPulse} cx={x} cy={y} r="18" fill="none" stroke={item.color} strokeWidth="2"/>
            <circle cx={x} cy={y} r="13" fill="#16282c" stroke="#e5eee7" strokeWidth="2"/>
            <text x={x} y={y + 4} textAnchor="middle" fill="white" fontSize="11" fontWeight="700">{count}</text>
          </g> : null;
        })}
      </svg>
      {regions.map((item, index) => <button key={item.name} type="button" className={styles.regionKey} style={{ background: item.color }} aria-pressed={region === index} onClick={() => setRegion(region === index ? null : index)}>
        {item.name} · {assigned.filter(work => colors[work.slug] === index).length}
      </button>)}
    </div>
    <p className={styles.shelfHint}>Colors sampled from previews. Select a region to explore its works.</p>
    {assigned.length < works.length && <p className={styles.shelfHint}>Some previews are still loading or could not be sampled.</p>}
    <div className={styles.clipDesk}>{visible.map(work => <Link key={work.slug} className={styles.clippedPaper} href={artPath(username, `/work/${work.slug}`)}>
      <span className={styles.clipImage}><Image src={artworkPreview(work.image)} alt="" fill sizes="220px" unoptimized /></span>
      <strong>{work.title}</strong><small>{work.shelf || categoryLabel(work.category)}</small>
    </Link>)}</div>
  </section>;
}
