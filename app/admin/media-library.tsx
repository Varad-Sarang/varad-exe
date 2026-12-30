"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { transferFile, UploadIndicator, type UploadProgress } from "./upload-progress";
import { uploadVideo } from "./video-transfer";

type MediaItem = { id: string; title: string; size: number; date: string; kind: "image" | "video"; url: string };

export default function MediaLibrary({ onSelect, selecting }: { onSelect: (item: MediaItem) => void; selecting: boolean }) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("");
  const [filter, setFilter] = useState<"all" | "image" | "video">("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [consoleVideos, setConsoleVideos] = useState<{ key: string; title: string; size: number }[] | null>(null);
  const [conversions, setConversions] = useState<{ id: string; title: string; status: string }[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/library", { cache: "no-store" });
      const data = await response.json() as { items?: MediaItem[]; conversions?: typeof conversions; error?: string };
      if (!response.ok) throw new Error(data.error || "Could not load media.");
      setItems(data.items || []);
      setConversions(data.conversions || []);
    } catch (error) { setError(error instanceof Error ? error.message : "Could not load media."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => void refresh(), 0); return () => window.clearTimeout(timer); }, [refresh]);
  useEffect(() => {
    if (!conversions.some(job => job.status !== "failed")) return;
    const timer = window.setInterval(() => { void refresh(); }, 10000);
    return () => window.clearInterval(timer);
  }, [conversions, refresh]);

  async function browseNeon() {
    setError("");
    try {
      const response = await fetch("/api/library-import", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not browse Neon.");
      setConsoleVideos(data.items);
    } catch (error) { setError(error instanceof Error ? error.message : "Could not browse Neon."); }
  }

  async function importVideo(key: string) {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/library-import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not import video.");
      setConsoleVideos(previous => previous?.filter(item => item.key !== key) || []);
      setFilter("video"); setQuery(""); await refresh();
    } catch (error) { setError(error instanceof Error ? error.message : "Could not import video."); }
    finally { setBusy(false); }
  }

  async function preparePhoneAudio(id: string) {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/video-conversion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action: "normalize" }) });
      if (!response.ok) throw new Error("Could not prepare phone-compatible audio.");
      await refresh();
    } catch (error) { setError(error instanceof Error ? error.message : "Conversion could not start."); }
    finally { setBusy(false); }
  }

  async function upload(file?: File) {
    if (!file) return;
    const ext = file.name.toLowerCase().split(".").pop();
    const videoType = ext === "mp4" ? "video/mp4" : ext === "webm" ? "video/webm" : ext === "mov" ? "video/quicktime" : "";
    const image = ["image/jpeg", "image/png", "image/webp"].includes(file.type);
    if ((!image && !videoType) || file.size > (image ? 12 : 250) * 1024 * 1024) {
      setError("Choose a JPG, PNG or WebP up to 12 MB, or MP4/WebM/MOV up to 250 MB."); return;
    }
    setBusy(true); setError("");
    setProgress({ name: file.name, loaded: 0, total: file.size, phase: "uploading", item: 1, count: 1 });
    const report = (fraction: number) => setProgress(p => p ? { ...p, loaded: Math.round(file.size * fraction), phase: fraction >= 1 ? "processing" : "uploading" } : p);
    const mediaTitle = title.trim().slice(0, 200) || file.name.replace(/\.[^.]+$/, "");
    try {
      if (image) {
        const form = new FormData(); form.append("file", file); form.append("title", mediaTitle);
        const response = await transferFile("/api/library", "POST", form, {}, report);
        if (response.status < 200 || response.status >= 300) throw new Error("Image upload failed.");
      } else {
        await uploadVideo(file, videoType, mediaTitle, report);
      }
      setProgress(p => p ? { ...p, loaded: file.size, phase: "complete" } : p);
      setTitle("");
      await refresh();
    } catch (error) {
      setProgress(p => p ? { ...p, phase: "error" } : p);
      setError(error instanceof Error ? error.message : "Upload failed.");
    } finally { setBusy(false); if (input.current) input.current.value = ""; }
  }

  const visible = items.filter(item => (filter === "all" || item.kind === filter) && item.title.toLowerCase().includes(query.toLowerCase()));
  return <section className="studio-library" aria-label="Media library">
    <div className="studio-library-heading"><div><b>Media library</b><p>Upload once, preview and reuse in your artwork cards.</p></div>
      <input aria-label="New media title" placeholder="Media title (optional)" value={title} maxLength={200} onChange={e => setTitle(e.target.value)}/>
      <input ref={input} type="file" hidden accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov" onChange={event => void upload(event.target.files?.[0])}/>
      <button type="button" disabled={busy} onClick={() => input.current?.click()}>＋ Upload media</button>
    </div>
    <UploadIndicator progress={progress}/>
    {conversions.map(job => <div key={job.id} className="hint" role="status"><b>{job.title}</b> · {job.status === "failed" ? "Conversion failed" : "Converting to MP4"}
      {job.status === "failed" && <button type="button" onClick={async () => { await fetch("/api/video-conversion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: job.id }) }); await refresh(); }}>Retry conversion</button>}
    </div>)}
    <div><button type="button" onClick={() => void browseNeon()}>Browse Neon uploads</button></div>
    {consoleVideos && <div className="studio-library-grid">{consoleVideos.length ? consoleVideos.map(item => <article key={item.key}>
      <strong>{item.title}</strong><small>{(item.size / 1048576).toFixed(2)} MB</small>
      <button type="button" disabled={busy} onClick={() => void importVideo(item.key)}>Import video</button>
    </article>) : <p>No unimported videos found in your uploads.</p>}</div>}
    {error && <p role="alert">{error} <button type="button" onClick={() => { setError(""); void refresh(); }}>Retry library</button></p>}
    <div className="studio-library-filters"><input aria-label="Search media" placeholder="Search media" value={query} onChange={e => setQuery(e.target.value)}/>
      <select aria-label="Media type" value={filter} onChange={e => setFilter(e.target.value as typeof filter)}><option value="all">All media</option><option value="image">Images</option><option value="video">Videos</option></select>
    </div>
    {loading ? <p>Loading library…</p> : !visible.length ? <p>No matching media yet.</p> : <div className="studio-library-grid">{visible.map(item => <article key={`${item.kind}-${item.id}`}>
      {item.kind === "image" ? <div className="studio-library-thumb">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={item.url.startsWith("/api/library-image") || item.url.startsWith("/api/media") ? item.url + "&preview=1" : item.url} alt="" loading="lazy"/></div>
        : selected === item.id ? <video src={item.url.startsWith("/api/video?") ? `${item.url}&format=stream` : item.url} controls playsInline preload="metadata"/> : <button type="button" className="studio-library-thumb" onClick={() => setSelected(item.id)}>▶ Preview video</button>}
      <strong>{item.title}</strong><small>{item.kind} · {(item.size / 1048576).toFixed(2)} MB · {new Date(item.date).toLocaleDateString()}</small>
      <button type="button" onClick={() => onSelect(item)}>{selecting ? "Attach to artwork" : "Use in new artwork"}</button>
      {item.kind === "video" && <button type="button" disabled={busy || conversions.some(job => job.id === item.id && job.status !== "failed")} onClick={() => void preparePhoneAudio(item.id)}>Prepare phone-compatible audio</button>}
    </article>)}</div>}
  </section>;
}

export type { MediaItem };
