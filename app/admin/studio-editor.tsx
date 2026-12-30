"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { servicePackages as defaultServicePackages, type ServicePackage } from "@/app/paid-works/packages";
import { artworks as defaultArtworks, categories as artCategories, type Artwork } from "@/app/art/data";
import { transferFile, UploadIndicator, type UploadProgress } from "./upload-progress";
import MediaLibrary, { type MediaItem } from "./media-library";
import { artworkPreview } from "@/app/art/art-preview";

type Project = { title: string; description: string; color: string; featured: boolean; image?: string; technologies?: string[]; role?: string; year?: string; githubUrl?: string; liveUrl?: string; problem?: string; solution?: string; outcome?: string };
type Creative = { title: string; image: string };
type Data = {
  name: string; role: string; intro: string; about: string; skills: string[]; projects: Project[];
  profilePhoto?: string; email: string; linkedin: string; instagram: string; resumeName?: string; resumeData?: string; creatives: Creative[];
  artworks: Artwork[];
  theme?: "terminal" | "blueprint" | "signal" | "community" | "future";
  cleanMode?: boolean;
  servicePackages: ServicePackage[];
};
const defaults: Data = {
  name: "VARAD", role: "Developer & creative technologist", intro: "I build thoughtful software that feels a little more human.",
  theme: "terminal",
  about: "I’m a developer who gets excited about turning complex ideas into useful, carefully made products. I care about the details, the edge cases, and shipping work that makes someone’s day easier.",
  skills: ["TypeScript", "React", "Next.js", "Creative coding"],
  projects: [
    { title: "Tandem", description: "From ‘who owes who’ to money that finally feels shared.", color: "ink", featured: true },
    { title: "Forge", description: "Getting a new engineer from day one to shipping without the panic.", color: "yellow", featured: true },
    { title: "Goodkind", description: "A little more good in the everyday routine.", color: "blue", featured: false },
  ],
  email: "hello@varad.exe", linkedin: "https://linkedin.com/in/varad", instagram: "https://instagram.com/varad.exe", creatives: [], artworks: defaultArtworks, servicePackages: defaultServicePackages,
};
const sections = ["Profile", "About & skills", "Projects", "Creative work", "Art archive", "Paid Works", "Socials & contact"];
const icons = ["◉", "✿", "▦", "✳", "◈", "▰", "↗"];
const memoryDrafts = new Map<string, string>();
const unavailableDraftCaches = new Set<string>();

function getLocalValue(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function setLocalValue(key: string, value: string) {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}

function subscribeDraft(callback: () => void) {
  window.addEventListener("varad-draft-change", callback);
  window.addEventListener("storage", callback);
  return () => { window.removeEventListener("varad-draft-change", callback); window.removeEventListener("storage", callback); };
}
function activeUsername() { return getLocalValue("varad-active-username") || "varad"; }
function readDraft() { const username = activeUsername(); return memoryDrafts.get(username) || getLocalValue(`varad-portfolio:${username}`) || (username === "varad" ? getLocalValue("varad-portfolio") : null) || JSON.stringify(defaults); }
function writeDraft(value: Data) {
  const username = activeUsername();
  const serialized = JSON.stringify(value);
  memoryDrafts.set(username, serialized);
  // Browser storage is only a convenience cache. The account API/database is the source of truth.
  if (!unavailableDraftCaches.has(username) && !setLocalValue(`varad-portfolio:${username}`, serialized)) unavailableDraftCaches.add(username);
  window.dispatchEvent(new Event("varad-draft-change"));
}
function subscribePublished(callback: () => void) {
  window.addEventListener("varad-published-change", callback);
  window.addEventListener("storage", callback);
  return () => { window.removeEventListener("varad-published-change", callback); window.removeEventListener("storage", callback); };
}
function readPublished() { const username = activeUsername(); return getLocalValue(`varad-published:${username}`) || (username === "varad" ? getLocalValue("varad-published") : null) || "false"; }
async function uploadMediaBlob(blob: Blob, filename: string, onProgress?: (fraction: number) => void): Promise<string> {
  const form = new FormData();
  form.append("file", blob, filename);
  if (onProgress) {
    const response = await transferFile("/api/media", "POST", form, {}, onProgress);
    const result = JSON.parse(response.text) as { url?: string; error?: string };
    if (response.status < 200 || response.status >= 300 || !result.url) throw new Error(result.error || "Could not upload this image.");
    return result.url;
  }
  const response = await fetch("/api/media", { method: "POST", body: form });
  const result = await response.json() as { url?: string; error?: string };
  if (!response.ok || !result.url) throw new Error(result.error || "Could not upload this image.");
  return result.url;
}
async function imageData(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("Could not prepare this image.")), "image/jpeg", 0.78));
    return uploadMediaBlob(blob, `${fileTitle(file.name)}.jpg`);
  } finally { bitmap.close(); }
}
async function uploadArtworkImage(file: File, onProgress?: (fraction: number) => void): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Choose a JPG, PNG, or WebP image.");
  if (file.size > 12 * 1024 * 1024) throw new Error("Choose an artwork image under 12 MB.");
  return uploadMediaBlob(file, file.name, onProgress);
}
async function migrateInlineImages(value: Data): Promise<Data> {
  let changed = false;
  const migrate = async (source?: string) => {
    if (!source?.startsWith("data:image/")) return source;
    const blob = await fetch(source).then(response => response.blob());
    const url = await uploadMediaBlob(blob, "portfolio-image.jpg");
    changed = true;
    return url;
  };
  const migrateRequired = async (source: string) => (await migrate(source)) || source;
  const profilePhoto = await migrate(value.profilePhoto);
  const projects = await Promise.all(value.projects.map(async project => ({ ...project, image: await migrate(project.image) })));
  const creatives = await Promise.all(value.creatives.map(async creative => ({ ...creative, image: await migrateRequired(creative.image) })));
  const artworks = await Promise.all(value.artworks.map(async artwork => ({ ...artwork, image: await migrateRequired(artwork.image) })));
  return changed ? { ...value, profilePhoto, projects, creatives, artworks } : value;
}
function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read this file."));
    reader.onerror = () => reject(new Error("Could not read this file."));
    reader.readAsDataURL(file);
  });
}
function fileTitle(name: string) { return name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim() || "New project"; }

export default function Admin() {
  const draft = useSyncExternalStore(subscribeDraft, readDraft, () => JSON.stringify(defaults));
  const data = useMemo(() => ({ ...defaults, ...JSON.parse(draft) as Partial<Data> }), [draft]);
  const isPublished = useSyncExternalStore(subscribePublished, readPublished, () => "false");
  const [section, setSection] = useState(0);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [uploadCard, setUploadCard] = useState<string | null>(null);
  const [libraryTarget, setLibraryTarget] = useState<string | null>(null);
  const beginUpload = (file: File, item = 1, count = 1) => {
    setUploadProgress({ name: file.name, loaded: 0, total: file.size, phase: "uploading", item, count });
    return (fraction: number) => setUploadProgress(previous => previous ? {
      ...previous, loaded: Math.min(file.size, Math.round(file.size * fraction)),
      phase: fraction >= 1 ? "processing" : "uploading",
    } : previous);
  };
  const finishUpload = (phase: "complete" | "error") => setUploadProgress(previous => previous ? { ...previous, phase } : previous);
  const [ready, setReady] = useState(false);
  const [accountEmail, setAccountEmail] = useState("");
  const [accountUsername, setAccountUsername] = useState("varad");
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const profileInput = useRef<HTMLInputElement>(null);
  const projectInput = useRef<HTMLInputElement>(null);
  const creativeInput = useRef<HTMLInputElement>(null);
  const artInput = useRef<HTMLInputElement>(null);
  const resumeInput = useRef<HTMLInputElement>(null);
  const published = isPublished === "true";
  const notify = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(""), 3000); };

  useEffect(() => {
    let active = true;
    void fetch("/api/account").then(response => response.json()).then(async (account: { authenticated: boolean; email?: string; username?: string }) => {
      if (!account.authenticated) { window.location.replace("/account"); return; }
      if (!active) return;
      const username = account.username || "varad";
      setLocalValue("varad-active-username", username);
      setAccountUsername(username);
      setAccountEmail(account.email || "");
      const response = await fetch("/api/portfolio");
      if (!response.ok) { window.location.replace("/account"); return; }
      const remote = await response.json() as { draft: Data | null; published: boolean };
      const localDraft = getLocalValue(`varad-portfolio:${username}`) || (username === "varad" ? getLocalValue("varad-portfolio") : null);
      const localPublished = getLocalValue(`varad-published-portfolio:${username}`) || (username === "varad" ? getLocalValue("varad-published-portfolio") : null);
      const local = localDraft || localPublished;
      const wasPublished = Boolean(localPublished);
      const accountDefaults = { ...defaults, name: username.replace(/-/g, " ").replace(/\b\w/g, letter => letter.toUpperCase()), email: account.email || defaults.email };
      const content = { ...defaults, ...(remote.draft || (local ? JSON.parse(local) as Data : accountDefaults)) };
      let prepared = content;
      try { prepared = await migrateInlineImages(content); }
      catch { notify("Some older images could not be moved into media storage. Try opening Studio again when your connection is stable."); }
      writeDraft(prepared);
      setLocalValue(`varad-published:${username}`, String(remote.published || (!remote.draft && wasPublished)));
      window.dispatchEvent(new Event("varad-published-change"));
      if ((!remote.draft && local) || prepared !== content) {
        const migratedResponse = await fetch("/api/portfolio", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: prepared, publish: !remote.draft && wasPublished }) });
        if (!migratedResponse.ok) notify("Images moved, but the draft needs a manual save.");
      }
      if (active) setReady(true);
    }).catch(() => { if (active) { notify("Could not load your saved portfolio. Check your connection and refresh."); setReady(true); } });
    return () => { active = false; };
  }, []);

  const goToStep = (next: number) => { setSection(Math.max(0, Math.min(sections.length - 1, next))); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const update = (key: keyof Data, value: Data[keyof Data]) => {
    try {
      const next = { ...data, [key]: value };
      writeDraft(next);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => { void fetch("/api/portfolio", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: next }) }).then(response => { if (!response.ok) notify("Auto-save failed. Use Save draft to try again."); }).catch(() => notify("Auto-save could not reach your account. Check your connection and try Save draft.")); }, 500);
      return true;
    }
    catch (error) { notify(error instanceof Error ? error.message : "Could not save this change."); return false; }
  };
  const save = async (publish = false) => {
    try {
      writeDraft(data);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      const response = await fetch("/api/portfolio", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data, publish }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save your portfolio.");
      if (publish) { setLocalValue(`varad-published:${accountUsername}`, "true"); window.dispatchEvent(new Event("varad-published-change")); }
      notify(publish ? "Your portfolio is live. Nice work!" : "Draft saved to your account.");
    } catch (error) { notify(error instanceof Error ? error.message : "Could not save your portfolio."); }
  };
  const moveProject = (index: number, direction: number) => {
    const projects = [...data.projects];
    const target = index + direction;
    if (target < 0 || target >= projects.length) return;
    [projects[index], projects[target]] = [projects[target], projects[index]];
    update("projects", projects);
  };
  const moveServicePackage = (index: number, direction: number) => {
    const packages = [...data.servicePackages];
    const target = index + direction;
    if (target < 0 || target >= packages.length || packages[target].category !== packages[index].category) return;
    [packages[index], packages[target]] = [packages[target], packages[index]];
    update("servicePackages", packages);
  };
  const updateArtwork = (index: number, changes: Partial<Artwork>) => {
    update("artworks", data.artworks.map((work, itemIndex) => itemIndex === index ? { ...work, ...changes, placeholder: changes.image ? false : work.placeholder } : work));
  };
  const useLibraryMedia = (item: MediaItem) => {
    const index = data.artworks.findIndex(work => work.slug === libraryTarget);
    if (index >= 0) {
      updateArtwork(index, item.kind === "video" ? { videoSrc: item.url } : { image: item.url });
    } else {
      const artwork: Artwork = {
        slug: `library-${Date.now()}`, title: item.title, category: item.kind === "video" ? "video-edits" : "digital-art",
        image: item.kind === "image" ? item.url : "/art/placeholders/signal.svg",
        alt: item.title, description: "", tools: [], featured: false, placeholder: item.kind === "video",
        ...(item.kind === "video" ? { videoSrc: item.url } : {}),
      };
      update("artworks", [...data.artworks, artwork]);
    }
    setLibraryTarget(null);
    notify("Media added to your draft.");
  };
  const moveArtwork = (index: number, direction: number) => {
    const next = [...data.artworks];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    update("artworks", next);
  };
  const addArtworks = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploadCard(null);
    setBusy(true);
    try {
      const selected = Array.from(files).filter(file => file.type.startsWith("image/")).slice(0, 12);
      const additions: Artwork[] = [];
      for (const [index, file] of selected.entries()) {
        const image = await uploadArtworkImage(file, beginUpload(file, index + 1, selected.length));
        additions.push({
          slug: `${fileTitle(file.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "artwork"}-${Date.now()}-${index}`,
          title: fileTitle(file.name), category: "digital-art", tools: [], description: "Add a short description of this artwork.",
          image, alt: `Artwork: ${fileTitle(file.name)}`, featured: false, placeholder: false,
        });
      }
      if (!additions.length) { notify("Choose one or more image files for the art archive."); return; }
      if (update("artworks", [...data.artworks, ...additions])) { finishUpload("complete"); notify(`${additions.length} ${additions.length === 1 ? "artwork added" : "artworks added"} to your draft.`); }
    } catch (error) { finishUpload("error"); notify(error instanceof Error ? error.message : "Could not add these artworks."); }
    finally { setBusy(false); if (artInput.current) artInput.current.value = ""; }
  };
  const replaceArtworkImage = async (index: number, file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { notify("Choose a JPG, PNG, or WebP image."); return; }
    setBusy(true);
    setUploadCard(data.artworks[index]?.slug || null);
    try { updateArtwork(index, { image: await uploadArtworkImage(file, beginUpload(file)), alt: `Artwork: ${data.artworks[index]?.title || "Untitled"}` }); finishUpload("complete"); }
    catch (error) { finishUpload("error"); notify(error instanceof Error ? error.message : "Could not update this artwork image."); }
    finally { setBusy(false); }
  };
  const uploadArtworkVideo = async (index: number, file?: File) => {
    if (!file) return;
    setUploadCard(data.artworks[index]?.slug || null);
    const reportProgress = beginUpload(file);
    const contentType = ["video/mp4", "video/webm"].includes(file.type) ? file.type : file.name.toLowerCase().endsWith(".mp4") ? "video/mp4" : file.name.toLowerCase().endsWith(".webm") ? "video/webm" : "";
    if (!contentType || file.size > 250 * 1024 * 1024) { finishUpload("error"); notify("Choose an MP4 or WebM under 250 MB."); return; }
    setBusy(true);
    try {
      const request = async (body: object) => {
        const response = await fetch("/api/video", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not prepare video upload.");
        return result;
      };
      const { id, upload } = await request({ contentType, size: file.size });
      let response: { status: number; text: string };
      if (upload.method === "POST") {
        const form = new FormData();
        for (const [key, value] of Object.entries(upload.fields)) form.append(key, String(value));
        form.append("file", file);
        response = await transferFile(upload.url, "POST", form, {}, reportProgress);
      } else {
        response = await transferFile(upload.url, "PUT", file, upload.headers || {}, reportProgress);
      }
      if (response.status < 200 || response.status >= 300) throw new Error("Video upload failed. Check storage access and try again.");
      const result = await request({ id, contentType, title: data.artworks[index].title });
      updateArtwork(index, { videoSrc: result.url });
      finishUpload("complete");
      notify("Video uploaded to your draft.");
    } catch (error) { finishUpload("error"); notify(error instanceof Error ? error.message : "Could not upload video."); }
    finally { setBusy(false); }
  };
  const uploadProfile = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { notify("Choose a JPG, PNG, or WebP image."); return; }
    setBusy(true);
    try { if (update("profilePhoto", await imageData(file))) notify("Profile photo added to your draft."); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not upload this photo."); }
    finally { setBusy(false); if (profileInput.current) profileInput.current.value = ""; }
  };
  const addProjects = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const images = await Promise.all(Array.from(files).filter(file => file.type.startsWith("image/")).slice(0, 12).map(async file => ({ title: fileTitle(file.name), image: await imageData(file) })));
      const additions = images.map((item, i) => ({ ...item, description: "Add a short note about this project.", color: ["ink", "yellow", "blue"][((data.projects.length + i) % 3)], featured: false }));
      if (!additions.length) { notify("Choose one or more image files for your projects."); return; }
      if (update("projects", [...data.projects, ...additions])) notify(`${additions.length} ${additions.length === 1 ? "project added" : "projects added"} to your draft.`);
    } catch (error) { notify(error instanceof Error ? error.message : "Could not add these images."); }
    finally { setBusy(false); if (projectInput.current) projectInput.current.value = ""; }
  };
  const addCreative = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const works = await Promise.all(Array.from(files).filter(file => file.type.startsWith("image/")).slice(0, 12).map(async file => ({ title: fileTitle(file.name), image: await imageData(file) })));
      if (!works.length) { notify("Choose one or more image files for your gallery."); return; }
      if (update("creatives", [...data.creatives, ...works])) notify(`${works.length} ${works.length === 1 ? "piece added" : "pieces added"} to your gallery.`);
    } catch (error) { notify(error instanceof Error ? error.message : "Could not add these images."); }
    finally { setBusy(false); if (creativeInput.current) creativeInput.current.value = ""; }
  };
  const uploadResume = async (file?: File) => {
    if (!file) return;
    if (file.type !== "application/pdf") { notify("Choose a PDF résumé."); return; }
    if (file.size > 1_500_000) { notify("For browser storage, choose a PDF under 1.5 MB."); return; }
    try {
      const resumeData = await readFile(file);
      writeDraft({ ...data, resumeName: file.name, resumeData });
      notify("Résumé added to your draft.");
    } catch (error) { notify(error instanceof Error ? error.message : "Could not add this résumé."); }
    finally { if (resumeInput.current) resumeInput.current.value = ""; }
  };

  if (!ready) return <main className="account-shell"><p className="account-intro">Opening your portfolio studio…</p></main>;
  return <main className="admin-shell">
    <aside className="admin-sidebar">
      <Link href="/" className="admin-brand"><span>✿</span> VARAD.EXE</Link>
      <div className="side-caption">YOUR WORKSPACE</div>
      <nav aria-label="Portfolio editor sections" data-tour="studio-nav">{sections.map((item, i) => <button type="button" key={item} onClick={() => goToStep(i)} className={section === i ? "side-active" : ""} aria-current={section === i ? "step" : undefined}><span>{icons[i]}</span>{item}{section === i && <i/>}</button>)}</nav>
      <div className="sidebar-bottom"><button type="button" className="studio-guide-button" onClick={() => window.dispatchEvent(new Event("varad-start-tour"))}>Replay studio guide</button><span className="online-dot"/>Saved to your account <small>{accountEmail} · private until published</small><button type="button" className="signout-button" onClick={async () => { await fetch("/api/account", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) }); window.location.replace("/"); }}>Sign out</button><button type="button" className="delete-account-button" onClick={async () => { const confirmation = window.prompt(`Delete /${accountUsername} permanently? This removes your account, portfolio, and published page. Type ${accountUsername} to confirm.`); if (confirmation !== accountUsername) return; const response = await fetch("/api/account", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmation }) }); const result = await response.json(); if (!response.ok) { notify(result.error || "Could not delete account."); return; } for (const key of [`varad-portfolio:${accountUsername}`, `varad-published-portfolio:${accountUsername}`, `varad-published:${accountUsername}`]) { try { localStorage.removeItem(key); } catch { /* Local cleanup is best effort. */ } } try { localStorage.removeItem("varad-active-username"); } catch { /* Ignore unavailable browser storage. */ } window.location.replace("/"); }}>Delete account</button></div>
    </aside>
    <section className="admin-main">
      <header className="admin-topbar"><div><span className="crumb">WORKSPACE /</span> {sections[section]} <small className="account-public-url">PUBLIC / {typeof window === "undefined" ? "" : window.location.host}/{accountUsername}</small></div><div className="admin-actions" data-tour="studio-publish"><button type="button" className={`preview-button cleaner-topbar${data.cleanMode ? " is-on" : ""}`} data-tour="studio-clean" aria-pressed={Boolean(data.cleanMode)} onClick={() => update("cleanMode", !data.cleanMode)}>{data.cleanMode ? "Cleaner on" : "Cleaner UI"}</button><a className="preview-button" href={`/${accountUsername}?preview=draft`} target="_blank" rel="noreferrer">↗ &nbsp; Preview site</a><a className="preview-button" href={`/${accountUsername}`} target="_blank" rel="noreferrer">↗ &nbsp; Public link</a><button type="button" className="publish-button" onClick={() => save(true)}>Publish portfolio <span>↗</span></button></div></header>
      <div className="editor-layout">
        <div className="editor-column">
      <div className="editor-heading"><div className="eyebrow">MAKE IT YOURS <span>✳</span><span className="step-count">STEP 0{section + 1} / 0{sections.length}</span></div><h1>{["Your story, first.", "The little details.", "Show what you’ve made.", "Make room for play.", "Curate your art archive.", "Set up your services.", "Let’s keep in touch."][section]}</h1><p>{["Start with the basics. The layout takes care of the rest.", "A few words about how you work, and the things you’re great at.", "Add several projects at once, put the best ones up front, and reorder any time.", "Add your experiments, sketches, and things made just for fun.", "Manage the artworks shown on /art: images, medium, details, order, and featured work.", "Edit your Paid Works packages, starting prices, and deliverables.", "Give people a way to find you beyond this page."][section]}</p></div>

          {section === 0 && <div className="form-card"><div className="form-card-head"><span>01</span><div><b>First impressions</b><small>The first thing people see on your page.</small></div><i>✳</i></div>
            <label>Your name <input value={data.name} onChange={e => update("name", e.target.value)} placeholder="Your name"/></label>
            <label>What do you do? <input value={data.role} onChange={e => update("role", e.target.value)} placeholder="Designer, developer, maker…"/></label>
            <label>Your one-liner <textarea rows={2} value={data.intro} onChange={e => update("intro", e.target.value)} placeholder="A sentence that sounds like you."/></label>
            <div className="hint"><span>✦</span> Short and unmistakably you works best. This appears right under your name.</div>
            <div className="field-heading"><b>Choose a visual system</b><small>Switch the public portfolio’s colors and interface details.</small></div>
            <div className="theme-picker" role="group" aria-label="Portfolio theme" data-tour="studio-theme">
              {([{ id: "terminal", label: "Terminal", detail: "Carbon · signal green" }, { id: "blueprint", label: "Blueprint", detail: "Navy · electric blue" }, { id: "signal", label: "Signal", detail: "Graphite · amber" }, { id: "community", label: "Community", detail: "Pixel grid · acid lime" }, { id: "future", label: "Future", detail: "AI noir · soft chrome" }] as const).map(theme => <button type="button" key={theme.id} className={`theme-choice theme-choice-${theme.id} ${data.theme === theme.id ? "theme-choice-active" : ""}`} aria-pressed={data.theme === theme.id} onClick={() => update("theme", theme.id)}><span className="theme-choice-preview">
                {theme.id === "terminal" ? <><i className="preview-terminal-lights"><b/><b/><b/></i><code><em>$</em> whoami<span>_</span></code><small>● SYSTEM READY</small></> : theme.id === "blueprint" ? <><i className="preview-blueprint-cross">+</i><i className="preview-blueprint-ring"><b/></i><small>FIG 01 · 001</small></> : theme.id === "signal" ? <><svg viewBox="0 0 120 34" aria-hidden="true"><path d="M0 17h20l7-10 9 20 10-15 8 5h15l8-11 9 22 10-16 8 5h16"/></svg><small>LIVE SIGNAL → BUILD</small></> : theme.id === "community" ? <><i className="preview-pixel-planet"/><code>COMMUNITY<span>/∞</span></code><small>◈ NETWORK LIVE</small></> : <><i className="preview-ai-orb"/><code>THE FUTURE</code><small>AI × HUMANITY</small></>}
              </span><b>{theme.label}</b><small>{theme.detail}</small></button>)}
            </div>
            <button type="button" className={`clean-mode-toggle${data.cleanMode ? " is-on" : ""}`} aria-pressed={Boolean(data.cleanMode)} onClick={() => update("cleanMode", !data.cleanMode)}><span className="clean-mode-switch" aria-hidden="true"><i/></span><div><b>Cleaner UI</b><small>Quieter public page: more space, less chrome, smoother motion. Publish to make it the default.</small></div><em>{data.cleanMode ? "On" : "Off"}</em></button>
            <div className="upload-row"><div className="avatar-mini" style={data.profilePhoto ? { backgroundImage: `url(${data.profilePhoto})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}>{data.profilePhoto ? "" : "V"}</div><div><b>Profile photo</b><small>{data.profilePhoto ? "Photo added · JPG, PNG, or WebP" : "JPG, PNG, or WebP · Square crops work best"}</small></div><input ref={profileInput} hidden className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp" onChange={e => void uploadProfile(e.target.files?.[0])}/><button type="button" disabled={busy} onClick={() => profileInput.current?.click()}>{busy ? "Working…" : data.profilePhoto ? "Change photo" : "Choose photo"}</button></div>
          </div>}

          {section === 1 && <div className="form-card"><div className="form-card-head"><span>02</span><div><b>A little about you</b><small>Give people a feel for how you see the world.</small></div><i>✿</i></div>
            <label>Your introduction <textarea rows={6} value={data.about} onChange={e => update("about", e.target.value)} placeholder="Tell your story…"/></label>
            <div className="field-heading"><b>Skills & good stuff</b><small>Each skill becomes a colourful tag on your page.</small></div>
            <div className="skill-edit-list">{data.skills.map((skill, i) => <div key={`${i}-${skill}`}><span className={`skill skill-${i % 4}`}>{skill}</span><button type="button" aria-label={`Remove ${skill}`} onClick={() => update("skills", data.skills.filter((_, idx) => idx !== i))}>×</button></div>)}</div>
            <form className="add-skill" onSubmit={e => { e.preventDefault(); const form = e.currentTarget; const input = new FormData(form).get("skill")?.toString().trim(); if (input && !data.skills.includes(input)) update("skills", [...data.skills, input]); form.reset(); }}><input name="skill" placeholder="Add a skill…"/><button>+ Add</button></form>
          </div>}

          {section === 2 && <div className="form-card"><div className="form-card-head"><span>03</span><div><b>Projects with a point of view</b><small>Choose multiple images to create project cards. Feature and reorder them below.</small></div><i>▦</i></div>
            <input ref={projectInput} hidden className="visually-hidden" type="file" accept="image/*" multiple onChange={e => void addProjects(e.target.files)}/>
            <button type="button" className="add-project upload-projects" disabled={busy} onClick={() => projectInput.current?.click()}><span>＋</span><b>{busy ? "Adding your images…" : "Choose project images"}</b><small>Select multiple images at once · JPG, PNG, or WebP</small></button>
            <div className="project-list">{data.projects.map((p, i) => <article className="project-edit" key={`${i}-${p.title}`}><div className={`project-swatch swatch-${p.color}`}>{p.image ? <Image src={p.image} alt="" width={46} height={46} unoptimized/> : "✳"}</div><div className="project-edit-fields"><input aria-label="Project title" value={p.title} onChange={e => update("projects", data.projects.map((item, idx) => idx === i ? { ...item, title: e.target.value } : item))}/><input aria-label="Project description" value={p.description} onChange={e => update("projects", data.projects.map((item, idx) => idx === i ? { ...item, description: e.target.value } : item))}/><details className="project-case-edit"><summary>Case study details <span>{p.technologies?.length ? `${p.technologies.length} technologies` : "Add stack, links & story"}</span></summary><label>Technologies <input placeholder="Next.js, TypeScript, PostgreSQL" value={p.technologies?.join(", ") || ""} onChange={e => update("projects", data.projects.map((item, idx) => idx === i ? { ...item, technologies: e.target.value.split(",").map(v => v.trim()).filter(Boolean) } : item))}/></label><div className="project-case-row"><label>My role <input placeholder="Full-stack developer" value={p.role || ""} onChange={e => update("projects", data.projects.map((item, idx) => idx === i ? { ...item, role: e.target.value } : item))}/></label><label>Year <input placeholder="2026" value={p.year || ""} onChange={e => update("projects", data.projects.map((item, idx) => idx === i ? { ...item, year: e.target.value } : item))}/></label></div><div className="project-case-row"><label>GitHub URL <input type="url" placeholder="https://github.com/…" value={p.githubUrl || ""} onChange={e => update("projects", data.projects.map((item, idx) => idx === i ? { ...item, githubUrl: e.target.value } : item))}/></label><label>Live demo URL <input type="url" placeholder="https://…" value={p.liveUrl || ""} onChange={e => update("projects", data.projects.map((item, idx) => idx === i ? { ...item, liveUrl: e.target.value } : item))}/></label></div><label>Problem <textarea rows={2} placeholder="What needed solving?" value={p.problem || ""} onChange={e => update("projects", data.projects.map((item, idx) => idx === i ? { ...item, problem: e.target.value } : item))}/></label><label>Approach / solution <textarea rows={2} placeholder="How did you build it?" value={p.solution || ""} onChange={e => update("projects", data.projects.map((item, idx) => idx === i ? { ...item, solution: e.target.value } : item))}/></label><label>Outcome / impact <textarea rows={2} placeholder="What changed or what did you learn?" value={p.outcome || ""} onChange={e => update("projects", data.projects.map((item, idx) => idx === i ? { ...item, outcome: e.target.value } : item))}/></label></details><div className="project-meta"><label><input type="checkbox" checked={p.featured} onChange={e => update("projects", data.projects.map((item, idx) => idx === i ? { ...item, featured: e.target.checked } : item))}/> Feature on homepage</label><span><button type="button" aria-label={`Move ${p.title} up`} disabled={i === 0} onClick={() => moveProject(i, -1)}>↑</button><button type="button" aria-label={`Move ${p.title} down`} disabled={i === data.projects.length - 1} onClick={() => moveProject(i, 1)}>↓</button><button type="button" onClick={() => update("projects", data.projects.filter((_, idx) => idx !== i))}>Remove</button></span></div></div></article>)}</div>
            <button type="button" className="add-project" onClick={() => update("projects", [...data.projects, { title: "New project", description: "A little about what you made.", color: "blue", featured: false }])}>＋ &nbsp; Add a blank project</button>
          </div>}

          {section === 3 && <div className="form-card"><div className="form-card-head"><span>04</span><div><b>Little things, made for fun</b><small>Choose multiple pictures to build a colourful work gallery.</small></div><i>✳</i></div>
            <input ref={creativeInput} hidden className="visually-hidden" type="file" accept="image/*" multiple onChange={e => void addCreative(e.target.files)}/>
            <button type="button" className="add-project upload-projects" disabled={busy} onClick={() => creativeInput.current?.click()}><span>＋</span><b>{busy ? "Adding to your gallery…" : "Choose creative work images"}</b><small>Select multiple images at once · JPG, PNG, or WebP</small></button>
            <div className="creative-edit-list">{data.creatives.map((item, i) => <div className="creative-edit" key={`${i}-${item.title}`}><Image src={item.image} alt="" width={44} height={44} unoptimized/><input aria-label="Creative work title" value={item.title} onChange={e => update("creatives", data.creatives.map((work, idx) => idx === i ? { ...work, title: e.target.value } : work))}/><button type="button" aria-label={`Remove ${item.title}`} onClick={() => update("creatives", data.creatives.filter((_, idx) => idx !== i))}>×</button></div>)}</div>
            {!data.creatives.length && <p className="empty-state">Your gallery is waiting for its first happy accident.</p>}
          </div>}

          {section === 4 && <div className="form-card"><div className="form-card-head"><span>05</span><div><b>Art archive / independent collection</b><small>This separate archive powers your public /art pages after publishing.</small></div><i>◈</i></div>
            {libraryTarget && <p className="hint">Select media below for {data.artworks.find(work => work.slug === libraryTarget)?.title || "this artwork"}. <button type="button" onClick={() => setLibraryTarget(null)}>Cancel selection</button></p>}
            <MediaLibrary onSelect={useLibraryMedia} selecting={Boolean(libraryTarget)}/>
            {!uploadCard && <UploadIndicator progress={uploadProgress}/>}
            <input ref={artInput} hidden className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={e => void addArtworks(e.target.files)}/>
            <button type="button" className="add-project upload-projects" disabled={busy} onClick={() => artInput.current?.click()}><span>＋</span><b>{busy ? "Preparing artwork…" : "Add artwork to archive"}</b><small>Select multiple images · JPG, PNG, or WebP · originals up to 12 MB each</small></button>
            <div className="artwork-edit-list">{data.artworks.map((work, index) => <article className="artwork-edit" key={work.slug}>
              <Image src={artworkPreview(work.image)} alt="" width={88} height={112} unoptimized/>
              <div className="artwork-edit-fields">
                <button type="button" onClick={() => { setLibraryTarget(work.slug); document.querySelector(".studio-library")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>Choose from media library</button>
                <div className="artwork-edit-title"><label>Artwork title<input value={work.title} onChange={event => updateArtwork(index, { title: event.target.value })}/></label><label>Medium<select value={work.category} onChange={event => updateArtwork(index, { category: event.target.value as Artwork["category"] })}>{artCategories.map(category => <option key={category.id} value={category.id}>{category.label}</option>)}</select></label></div>
                <label>Description<textarea rows={2} value={work.description} onChange={event => updateArtwork(index, { description: event.target.value })}/></label>
                <div className="artwork-edit-title"><label>Year<input value={work.year || ""} onChange={event => updateArtwork(index, { year: event.target.value })} placeholder="2026"/></label><label>Tools<input value={work.tools.join(", ")} onChange={event => updateArtwork(index, { tools: event.target.value.split(",").map(tool => tool.trim()).filter(Boolean) })} placeholder="Photoshop, After Effects"/></label></div>
                <label className="artwork-image-replace">Upload video to Neon<input type="file" accept="video/mp4,video/webm,.mp4,.webm" disabled={busy} onChange={event => { void uploadArtworkVideo(index, event.target.files?.[0]); event.target.value = ""; }}/><small>MP4 or WebM, up to 250 MB. Original resolution is preserved.</small></label>
                {uploadCard === work.slug && <UploadIndicator progress={uploadProgress}/>}
                {work.videoSrc && <button type="button" onClick={() => updateArtwork(index, { videoSrc: "" })}>Remove video preview</button>}
                <label>Video preview URL<input value={work.videoSrc || ""} onChange={event => updateArtwork(index, { videoSrc: event.target.value })} placeholder="https://your-video-host.com/film.mp4"/><small>Uploaded videos appear here automatically. You can also use a direct video URL.</small></label>
                <label>Google Drive link<input type="url" value={work.driveUrl || ""} onChange={event => updateArtwork(index, { driveUrl: event.target.value })} placeholder="https://drive.google.com/…"/><small>Optional shared folder or source file for this artwork.</small></label>
                <label className="artwork-image-replace">Replace image<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={event => void replaceArtworkImage(index, event.target.files?.[0])}/></label>
                <div className="project-meta"><label><input type="checkbox" checked={work.featured} onChange={event => updateArtwork(index, { featured: event.target.checked })}/> Feature in archive</label><span><button type="button" aria-label={`Move ${work.title} up`} disabled={index === 0} onClick={() => moveArtwork(index, -1)}>↑</button><button type="button" aria-label={`Move ${work.title} down`} disabled={index === data.artworks.length - 1} onClick={() => moveArtwork(index, 1)}>↓</button><button type="button" onClick={() => update("artworks", data.artworks.filter((_, itemIndex) => itemIndex !== index))}>Remove</button></span></div>
              </div>
            </article>)}</div>
            {!data.artworks.length && <p className="empty-state">The archive is empty. Add artwork to build your public Art page.</p>}
            <p><a className="preview-button" href={`/${accountUsername}/art`} target="_blank" rel="noreferrer">↗ &nbsp; Open your published Art page</a></p>
            <p className="hint"><span>✦</span> Save keeps changes in your private draft. “Publish portfolio” updates /{accountUsername}/art for visitors.</p>
          </div>}

          {section === 5 && <div className="form-card paid-package-editor"><div className="form-card-head"><span>06</span><div><b>Paid Works packages</b><small>These settings are saved with your portfolio and appear after you publish.</small></div><i>▰</i></div>
            <div className="paid-editor-note"><b>Starting prices, your call.</b><p>Final quotes can still depend on the brief, source material, integrations, revisions, and delivery requirements.</p></div>
            {data.servicePackages.map((item, index) => <article className="paid-package-edit" key={item.id || index}>
              <div className="paid-package-edit-head"><span>{String(index + 1).padStart(2,"0")} / PACKAGE</span><div><button type="button" aria-label={`Move ${item.title} up`} disabled={index === 0 || data.servicePackages[index - 1]?.category !== item.category} onClick={() => moveServicePackage(index, -1)}>↑</button><button type="button" aria-label={`Move ${item.title} down`} disabled={index === data.servicePackages.length - 1 || data.servicePackages[index + 1]?.category !== item.category} onClick={() => moveServicePackage(index, 1)}>↓</button><button type="button" onClick={() => update("servicePackages", data.servicePackages.filter((_, i) => i !== index))}>Remove package ×</button></div></div>
              <label>Service folder <select value={item.category} onChange={event => update("servicePackages", data.servicePackages.map((pack, i) => i === index ? { ...pack, category: event.target.value as ServicePackage["category"] } : pack))}><option>Video Editing</option><option>Website Development</option></select></label>
              <label>Package name <input value={item.title} onChange={event => update("servicePackages", data.servicePackages.map((pack, i) => i === index ? { ...pack, title: event.target.value } : pack))}/></label>
              <div className="paid-editor-row"><label>Starting price <input value={item.price} onChange={event => update("servicePackages", data.servicePackages.map((pack, i) => i === index ? { ...pack, price: event.target.value } : pack))} placeholder="₹500+ or Let’s discuss"/></label><label>Short description <input value={item.summary} onChange={event => update("servicePackages", data.servicePackages.map((pack, i) => i === index ? { ...pack, summary: event.target.value } : pack))}/></label></div>
              <label>Included features <textarea rows={Math.min(8, Math.max(3, item.includes.length))} value={item.includes.join("\n")} onChange={event => update("servicePackages", data.servicePackages.map((pack, i) => i === index ? { ...pack, includes: event.target.value.split("\n").map(line => line.trim()).filter(Boolean) } : pack))} placeholder="One feature per line"/></label>
            </article>)}
            <div className="paid-package-add-row"><button type="button" className="add-project" onClick={() => update("servicePackages", [...data.servicePackages, { id: `custom-video-${Date.now()}`, category: "Video Editing", title: "New video package", price: "Let’s discuss", summary: "Describe what this package is for.", includes: [] }])}>＋ Add video package</button><button type="button" className="add-project" onClick={() => update("servicePackages", [...data.servicePackages, { id: `custom-web-${Date.now()}`, category: "Website Development", title: "New website package", price: "Let’s discuss", summary: "Describe what this package is for.", includes: [] }])}>＋ Add website package</button></div>
            {!data.servicePackages.length && <p className="empty-state">All packages are removed. Add a package above to show services here again.</p>}
          </div>}

          {section === 6 && <div className="form-card"><div className="form-card-head"><span>07</span><div><b>Good things happen when we talk</b><small>Contact details and résumé appear on your public page.</small></div><i>↗</i></div>
            <label>Email address <input value={data.email} onChange={e => update("email", e.target.value)} type="email" placeholder="you@example.com"/></label>
            <label>LinkedIn URL <input value={data.linkedin} onChange={e => update("linkedin", e.target.value)} placeholder="https://linkedin.com/in/you"/></label>
            <label>Instagram URL <input value={data.instagram} onChange={e => update("instagram", e.target.value)} placeholder="https://instagram.com/you"/></label>
            <div className="resume-field"><b>Résumé</b><small>PDF · Up to 1.5 MB for this browser-based draft</small><input ref={resumeInput} hidden className="visually-hidden" type="file" accept="application/pdf,.pdf" onChange={e => void uploadResume(e.target.files?.[0])}/>{data.resumeData ? <div className="resume-selected"><span>PDF</span><b>{data.resumeName}</b><a href={data.resumeData} download={data.resumeName || "resume.pdf"}>Download</a><button type="button" onClick={() => update("resumeData", "")}>Remove</button></div> : <button type="button" className="resume-upload" onClick={() => resumeInput.current?.click()}>↥ &nbsp; Choose résumé PDF <u>Browse files</u></button>}</div>
          </div>}

          <div className="editor-footer"><button type="button" className="save-button" onClick={() => void save()}>Save draft <span>⌘ S</span></button><span>Auto-saves to your account</span><div><button type="button" disabled={section === 0} onClick={() => goToStep(section - 1)}>← Back</button><button type="button" className="next-button" onClick={() => { if (section < sections.length - 1) goToStep(section + 1); else { notify("Setup complete — your draft is ready to preview."); document.querySelector(".admin-topbar")?.scrollIntoView({ behavior: "smooth" }); } }}>{section === sections.length - 1 ? "Finish setup ✓" : "Next step →"}</button></div></div>
        </div>
        <aside className="live-preview" data-tour="studio-preview"><div className="preview-head"><span><i/> LIVE PREVIEW</span><a href={`/${accountUsername}?preview=draft`} target="_blank" rel="noreferrer">↗</a></div><div className={`preview-paper${data.cleanMode ? " preview-paper-clean" : ""}`}><div className="preview-nav"><b>✿</b><span>★ HOME &nbsp;&nbsp; ♟ ABOUT &nbsp;&nbsp; ▦ WORK</span><small>♥ CONTACT</small></div><div className="preview-kicker">MADE THINGS</div><div className="preview-small">my name is</div><div className="preview-name">{data.name || "YOUR NAME"}</div><div className="preview-role">✦ &nbsp; {data.role || "YOUR ROLE"}</div><div className="preview-intro">{data.intro || "Your one-liner goes here."}</div><div className="preview-cta">✉ &nbsp; CONTACT ME</div><div className="preview-rule"/><div className="preview-about-title">what’s up</div><p className="preview-about">{data.about.slice(0, 130)}{data.about.length > 130 ? "…" : ""}</p><div className="preview-skills">{data.skills.slice(0, 4).map((s, i) => <span className={`skill skill-${i % 4}`} key={s}>{s}</span>)}</div><div className="preview-project-title">SELECTED WORK</div>{data.projects.filter(p => p.featured).slice(0, 2).map((p, i) => <div className={`preview-project pv-${i}`} key={p.title}><small>✦ &nbsp; PROJECT 0{i + 1}</small><b>{p.title}</b><span>{p.description.slice(0, 56)}{p.description.length > 56 ? "…" : ""}</span></div>)}<div className="preview-footer">DESIGNED WITH TOO MANY OPEN TABS ✿</div></div><div className="preview-note"><span>✳</span><p><b>A little layout magic.</b><br/>Your content flows into a portfolio automatically. Tweak it here; see it come alive.</p></div><div className="publish-status"><span className={published ? "status-live" : ""}/><div><b>{published ? "Published and looking good" : "Looking good so far"}</b><small>{published ? `Live at /${accountUsername}` : "Preview is private until you publish."}</small></div></div></aside>
      </div>
    </section>
    {notice && <div role="status" className="toast">✳ &nbsp; {notice}</div>}
  </main>;
}
