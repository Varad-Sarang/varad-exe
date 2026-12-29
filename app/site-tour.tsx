"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";

type Step = {
  id: string;
  title: string;
  copy: string;
  selector?: string;
  pad?: number;
  interactive?: boolean; // true = clicks pass through the overlay to the page
};

const siteSteps: Step[] = [
  { id: "welcome", title: "Welcome in.", copy: "This is a short walkthrough of the portfolio — where things live, and how to find your way around." },
  { id: "brand", title: "Home mark", copy: "The V> mark always brings you back to the top of the portfolio.", selector: "[data-tour='brand']", pad: 10 },
  { id: "nav", title: "Main pages", copy: "Home, About, Projects, Lab, and your account’s Art archive. Each page has its own link.", selector: "[data-tour='nav']", pad: 12 },
  { id: "contact", title: "Contact", copy: "When you want to reach out, this is the door. Email and socials live here.", selector: "[data-tour='contact']", pad: 10 },
  { id: "hero", title: "The introduction", copy: "Name, role, and the one-liner. This is the first impression — who this is, and what they make.", selector: "[data-tour='hero']", pad: 18 },
  { id: "about", title: "How they work", copy: "A longer note, skills, and a portrait. The human side of the page.", selector: "[data-tour='about']", pad: 16 },
  { id: "work", title: "Selected work", copy: "Featured projects live here. Open a case study for the stack, story, and links.", selector: "[data-tour='work']", pad: 16 },
  { id: "work-tabs", title: "Five projects, five folders", copy: "Each tab is a project. Click any folder to switch between them. Go on, try one.", selector: "[data-tour='work-tabs']", pad: 12, interactive: true },
  { id: "work-open", title: "Open a case study", copy: "The case study opens the full project story. GitHub and live demo links take visitors straight to the code and running build. Press Next to finish the tour.", selector: "[data-tour='work-open']", pad: 10 },
  { id: "lab", title: "The lab", copy: "Experiments, sketches, and a résumé when one is attached.", selector: "[data-tour='lab']", pad: 14 },
  { id: "studio", title: "Open studio", copy: "This is the editor. Cleaner mode lives next to it — tap Cleaner for a quieter layout, or Guide to replay this tour.", selector: "[data-tour='studio']", pad: 14 },
];

const studioSteps: Step[] = [
  { id: "studio-welcome", title: "Your studio", copy: "Everything you type here becomes the public portfolio. Drafts auto-save to your account." },
  { id: "studio-nav", title: "Your seven sections", copy: "Profile, skills, projects, creative work, your separate Art archive, services, then contact. Each section saves into your account draft.", selector: "[data-tour='studio-nav']", pad: 12 },
  { id: "studio-theme", title: "Visual system", copy: "Pick a theme, then turn on Cleaner UI if you want less chrome and more space on the live site.", selector: "[data-tour='studio-clean']", pad: 16 },
  { id: "studio-preview", title: "Live preview", copy: "The right column is a sketch of the public page. Open Preview site for the real thing.", selector: "[data-tour='studio-preview']", pad: 14 },
  { id: "studio-publish", title: "Go live", copy: "Preview stays private until you publish. Your public link is /your-username.", selector: "[data-tour='studio-publish']", pad: 12 },
];

// Bumped to v2 so the updated tour shows again for people who finished v1.
const SITE_KEY = "varad-tour-site-v2";
const STUDIO_KEY = "varad-tour-studio-v2";

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export default function SiteTour() {
  const pathname = usePathname();
  const studio = pathname === "/admin";
  const skip = pathname === "/account" || pathname === "/art" || pathname.startsWith("/art/");
  const steps = studio ? studioSteps : siteSteps;
  const storageKey = studio ? STUDIO_KEY : SITE_KEY;
  const [active, setActive] = useState(false);
  const [index, setIndex] = useState(0);
  const [folderSelected, setFolderSelected] = useState(false);
  const [spot, setSpot] = useState({ top: 0, left: 0, width: 0, height: 0, ready: false });

  const close = useCallback((done: boolean) => {
    setActive(false);
    if (done) {
      try { localStorage.setItem(storageKey, "done"); } catch { /* ignore */ }
    }
  }, [storageKey]);

  const start = useCallback((from = 0) => {
    setIndex(from);
    setFolderSelected(false);
    setActive(true);
  }, []);

  const goToStep = (next: number) => {
    setFolderSelected(false);
    setIndex(next);
  };

  useEffect(() => {
    if (skip) return;
    const replay = () => start(0);
    window.addEventListener("varad-start-tour", replay);
    const timer = window.setTimeout(() => {
      try {
        if (localStorage.getItem(storageKey) === "done") return;
      } catch { /* First visit even if storage fails. */ }
      start(0);
    }, 700);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("varad-start-tour", replay);
    };
  }, [skip, start, storageKey]);

  useEffect(() => {
    if (!active || steps[index]?.id !== "work-tabs") return;
    const onProjectFolderClick = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest("[data-tour-project-tab]")) setFolderSelected(true);
    };
    document.addEventListener("click", onProjectFolderClick);
    return () => document.removeEventListener("click", onProjectFolderClick);
  }, [active, index, steps]);

  useEffect(() => {
    if (!active) return;
    const step = steps[index];
    if (!step) return;
    let cancelled = false;
    const place = () => {
      if (!step.selector) {
        setSpot({ top: window.innerHeight / 2, left: window.innerWidth / 2, width: 0, height: 0, ready: true });
        return true;
      }
      const node = document.querySelector(step.selector);
      if (!(node instanceof HTMLElement)) return false;
      node.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center", inline: "nearest" });
      const measure = () => {
        if (cancelled) return;
        const box = node.getBoundingClientRect();
        const pad = step.pad ?? 12;
        const maxH = Math.min(box.height + pad * 2, Math.max(120, window.innerHeight * 0.56));
        setSpot({ top: box.top - pad, left: box.left - pad, width: box.width + pad * 2, height: maxH, ready: true });
      };
      measure();
      window.setTimeout(measure, 420);
      return true;
    };
    const wait = window.setTimeout(() => {
      if (cancelled) return;
      if (!place() && index < steps.length - 1) setIndex(current => current + 1);
      else if (!place()) close(true);
    }, 240);
    const onResize = () => { if (!cancelled) place(); };
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    return () => {
      cancelled = true;
      window.clearTimeout(wait);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
    };
  }, [active, close, index, steps]);

  // While an interactive step is showing, re-measure after any click on the
  // spotlighted area, because switching a project tab changes the panel height.
  useEffect(() => {
    if (!active) return;
    const step = steps[index];
    if (!step?.interactive || !step.selector) return;
    const selector = step.selector;
    const pad = step.pad ?? 12;
    const remeasure = () => {
      window.setTimeout(() => {
        const node = document.querySelector(selector);
        if (!(node instanceof HTMLElement)) return;
        const box = node.getBoundingClientRect();
        const maxH = Math.min(box.height + pad * 2, Math.max(120, window.innerHeight * 0.56));
        setSpot({ top: box.top - pad, left: box.left - pad, width: box.width + pad * 2, height: maxH, ready: true });
      }, 120);
    };
    document.addEventListener("click", remeasure, true);
    return () => document.removeEventListener("click", remeasure, true);
  }, [active, index, steps]);

  if (skip || !active) return null;
  const step = steps[index];
  if (!step) return null;
  const last = index === steps.length - 1;
  const requiresFolderClick = step.id === "work-tabs";
  const nextDisabled = requiresFolderClick && !folderSelected;
  const centered = !step.selector || !spot.width;
  const pad2 = (n: number) => String(n).padStart(2, "0");

  return (
    <div
      className={`site-tour${centered ? " is-welcome" : ""}${step.interactive ? " is-interactive" : ""}`}
      role="dialog"
      aria-modal={step.interactive ? "false" : "true"}
      aria-labelledby="site-tour-title"
    >
      <div className="site-tour-veil"/>
      <div className={`site-tour-spot${spot.ready ? " is-ready" : ""}${centered ? " is-idle" : ""}`} style={{ top: spot.top, left: spot.left, width: Math.max(spot.width, 8), height: Math.max(spot.height, 8) }}/>
      <div className="site-tour-card" key={step.id}>
        <span className="site-tour-kicker">{pad2(index + 1)} / {pad2(steps.length)}</span>
        <h2 id="site-tour-title">{step.title}</h2>
        <p>{step.copy}</p>
        {step.id === "work-tabs" && <small className="site-tour-folder-hint">{folderSelected ? "Folder opened. The project preview has changed." : "Click a project folder to unlock Next."}</small>}
        <div className="site-tour-progress" aria-hidden="true">{steps.map((item, i) => <i key={item.id} className={i === index ? "is-current" : i < index ? "is-done" : ""}/>)}</div>
        <div className="site-tour-actions">
          <button type="button" className="site-tour-skip" onClick={() => close(true)}>Skip</button>
          {index > 0 && <button type="button" onClick={() => goToStep(index - 1)}>Back</button>}
          <button type="button" className="site-tour-next" disabled={nextDisabled} style={{ backgroundColor: nextDisabled ? "#e8e5df" : "#191715", color: nextDisabled ? "#514d46" : "#ffffff", borderColor: nextDisabled ? "#c9c4ba" : "#191715", opacity: 1, visibility: "visible" }} onClick={() => last ? close(true) : goToStep(index + 1)}>{nextDisabled ? "Choose a folder" : last ? "Got it" : "Next"}</button>
        </div>
      </div>
    </div>
  );
}
