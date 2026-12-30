"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { Artwork } from "./data";
import styles from "./art.module.css";

export default function MediaViewer({ work }: { work: Artwork }) {
  const [position, setPosition] = useState(50);
  const [playing, setPlaying] = useState(false);
  const [videoUrl, setVideoUrl] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [videoError, setVideoError] = useState("");
  const resolving = useRef<Promise<string> | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const triedStream = useRef(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!playing) return;
    const video = videoRef.current;
    const stop = () => {
      video?.pause();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        stop();
        setPlaying(false);
        setWaiting(false);
      }
    };
    window.addEventListener("pagehide", stop);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", stop);
      document.removeEventListener("visibilitychange", onVisibility);
      stop();
    };
  }, [playing, pathname, work.slug]);

  function preparePlayback() {
    if (!work.videoSrc) return Promise.resolve("");
    if (resolving.current) return resolving.current;
    const source = work.videoSrc;
    const localVideo = source.startsWith("/api/video?");
    resolving.current = (async () => {
      let url = source;
      if (localVideo) {
        const response = await fetch(`${source}&format=json`, { cache: "no-store" });
        if (!response.ok) throw new Error("Video is unavailable.");
        const data = await response.json() as { url?: string };
        url = data.url || "";
      }
      if (!url) throw new Error("Video is unavailable.");
      setVideoUrl(url);
      return url;
    })().catch(error => { resolving.current = null; throw error; });
    return resolving.current;
  }

  function warmPlayback() {
    void preparePlayback().catch(() => {});
  }

  async function startPlayback() {
    triedStream.current = false;
    setVideoError("");
    setWaiting(true);
    setPlaying(true);
    try { await preparePlayback(); }
    catch { setWaiting(false); setPlaying(false); setVideoError("Video could not load. Please try again."); }
  }
  async function recoverPlayback() {
    const source = work.videoSrc;
    if (!triedStream.current && source?.startsWith("/api/video?")) {
      triedStream.current = true;
      setWaiting(true);
      setVideoUrl(`${source}&format=stream`);
      return;
    }
    setWaiting(false);
    setPlaying(false);
    resolving.current = null;
    setVideoUrl("");
    setVideoError("Video could not load. Please try again.");
  }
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
    {playing && work.videoSrc ? <>
      <video ref={videoRef} controls autoPlay playsInline preload="auto" poster={work.image} aria-label={`${work.title} video preview`} src={videoUrl || undefined}
        onWaiting={() => setWaiting(true)} onPlaying={() => setWaiting(false)} onCanPlay={() => setWaiting(false)}
        onError={() => { if (videoUrl) void recoverPlayback(); }}/>
      {waiting && <span className={styles.mediaNote} role="status">Buffering video…</span>}
    </> : <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={work.image} alt={work.alt}/>
      {work.videoSrc && <button type="button" className={styles.playButton} onPointerEnter={warmPlayback} onFocus={warmPlayback} onClick={() => void startPlayback()}>▶ Play video</button>}
      {videoError && <span className={styles.mediaNote} role="alert">{videoError}</span>}
      {work.category === "video-edits" && !work.videoSrc && <span className={styles.mediaNote}>Video preview not added</span>}
    </>}
  </div>;
}
