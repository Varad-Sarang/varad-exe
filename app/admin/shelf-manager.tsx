"use client";

import { useState } from "react";
import type { Artwork, ArtShelf } from "@/app/art/data";
import { artworkPreview } from "@/app/art/art-preview";

function sampleColor(source: string): Promise<[number, number, number] | null> {
  return new Promise(resolve => {
    const image = new window.Image();
    image.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 8000);
    image.onerror = () => { clearTimeout(timer); resolve(null); };
    image.onload = () => {
      clearTimeout(timer);
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 24;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return resolve(null);
        ctx.drawImage(image, 0, 0, 24, 24);
        const pixels = ctx.getImageData(0, 0, 24, 24).data;
        let r = 0, g = 0, b = 0, weight = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 3] < 128) continue;
          const saturation = Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) - Math.min(pixels[i], pixels[i + 1], pixels[i + 2]);
          const w = 1 + saturation / 64;
          r += pixels[i] * w; g += pixels[i + 1] * w; b += pixels[i + 2] * w; weight += w;
        }
        resolve(weight ? [r / weight, g / weight, b / weight] : null);
      } catch { resolve(null); }
    };
    image.src = artworkPreview(source);
  });
}

export default function ShelfManager({ shelves, works, onChange }: {
  shelves: ArtShelf[]; works: Artwork[]; onChange: (shelves: ArtShelf[], works?: Artwork[]) => void;
}) {
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [sampling, setSampling] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const matches = works.filter(w => w.title.toLowerCase().includes(query.toLowerCase()));
  function assign() {
    if (!target || !chosen.length) return;
    onChange(shelves, works.map(w => chosen.includes(w.slug) ? { ...w, shelf: target } : w));
    setMessage(`Assigned ${chosen.length} artworks to ${target}.`);
    setChosen([]);
  }
  function add() {
    const title = name.trim();
    if (!title || shelves.some(s => s.name.toLowerCase() === title.toLowerCase())) { setMessage("Enter a unique category name."); return; }
    onChange([...shelves, { id: crypto.randomUUID(), name: title }]);
    setName(""); setMessage("Category created. Select its artworks below.");
  }
  function rename(shelf: ArtShelf, title: string) {
    if (shelves.some(s => s.id !== shelf.id && s.name.toLowerCase() === title.trim().toLowerCase())) return;
    onChange(shelves.map(s => s.id === shelf.id ? { ...s, name: title } : s), works.map(w => w.shelf === shelf.name ? { ...w, shelf: title } : w));
  }
  async function autoColor(shelf: ArtShelf) {
    const members = works.filter(w => w.shelf?.trim() === shelf.name.trim());
    if (!members.length) { setMessage("Assign at least one artwork first."); return; }
    setSampling(shelf.id);
    const samples = [];
    for (let i = 0; i < members.length; i += 4) samples.push(...await Promise.all(members.slice(i, i + 4).map(w => sampleColor(w.image))));
    const valid = samples.filter((s): s is [number, number, number] => s !== null);
    if (valid.length) {
      const hex = "#" + [0, 1, 2].map(i => Math.round(valid.reduce((sum, s) => sum + s[i], 0) / valid.length).toString(16).padStart(2, "0")).join("");
      onChange(shelves.map(s => s.id === shelf.id ? { ...s, color: hex } : s));
      setMessage("Shelf color sampled from its artwork previews.");
    } else setMessage("Could not sample previews. Choose a color manually.");
    setSampling(null);
  }
  return <section className="artwork-edit-fields">
    <h3>Custom categories & shelves</h3>
    <p className="hint">Create themes such as Nature or Football, then select the works for each shelf.</p>
    <label>New category name<input maxLength={60} value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Nature"/></label>
    <button type="button" onClick={add}>Create category</button>
    {message && <p role="status">{message}</p>}
    {shelves.length > 0 && <div className="artwork-edit-fields">
      <h3>Organize existing artwork</h3>
      <label>Find artwork<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search titles"/></label>
      <label>Move to category<select value={target} onChange={event => setTarget(event.target.value)}><option value="">Choose category</option>{shelves.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}</select></label>
      <button type="button" onClick={() => setChosen(previous => Array.from(new Set([...previous, ...matches.map(w => w.slug)])))}>Select matching</button>
      <button type="button" onClick={() => setChosen([])}>Clear selection</button>
      <div className="shelf-assign-list">{matches.map(w => <label key={w.slug}><input type="checkbox" checked={chosen.includes(w.slug)} onChange={event => setChosen(previous => event.target.checked ? [...previous, w.slug] : previous.filter(id => id !== w.slug))}/> {w.title} <small>{w.shelf || "Unassigned"}</small></label>)}</div>
      <button type="button" disabled={!target || !chosen.length} onClick={assign}>Move selected ({chosen.length})</button>
    </div>}
    {shelves.map(shelf => <article className="artwork-edit-fields" key={shelf.id}>
      <label>Category name<input maxLength={60} value={shelf.name} onChange={event => rename(shelf, event.target.value)}/></label>
      <label>Shelf color<input type="color" value={shelf.color || "#70482c"} onChange={event => onChange(shelves.map(s => s.id === shelf.id ? { ...s, color: event.target.value } : s))}/></label>
      <button type="button" disabled={sampling !== null} onClick={() => void autoColor(shelf)}>{sampling === shelf.id ? "Sampling…" : "Extract color from artwork"}</button>
      <p className="hint">{works.filter(w => w.shelf?.trim() === shelf.name.trim()).length} artworks in this category</p>
      <button type="button" onClick={() => onChange(shelves.filter(s => s.id !== shelf.id), works.map(w => w.shelf === shelf.name ? { ...w, shelf: "" } : w))}>Remove category</button>
    </article>)}
  </section>;
}
