"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { getCleanOverride, setCleanOverride, subscribeCleanOverride } from "@/app/clean-ui";

export function useCleanPresentation(published?: boolean) {
  const override = useSyncExternalStore(subscribeCleanOverride, getCleanOverride, () => "");
  if (override === "on") return true;
  if (override === "off") return false;
  return Boolean(published);
}

export default function StudioDock({ publishedClean }: { publishedClean?: boolean }) {
  const clean = useCleanPresentation(publishedClean);
  return (
    <div className="studio-dock" data-tour="studio">
      <button type="button" className={`dock-clean${clean ? " is-on" : ""}`} aria-pressed={clean} onClick={() => setCleanOverride(clean ? "off" : "on")}>
        <i/>{clean ? "Original UI" : "Cleaner UI"}
      </button>
      <Link className="manage-link" href="/admin"><span>&gt;_</span> Open studio <b>↗</b></Link>
      <button type="button" className="dock-guide" onClick={() => window.dispatchEvent(new Event("varad-start-tour"))}>Guide</button>
    </div>
  );
}
