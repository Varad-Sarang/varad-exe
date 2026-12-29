"use client";

import { useEffect, useRef } from "react";
import styles from "./precision-cursor.module.css";

export default function PrecisionCursor() {
  const cursor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = cursor.current;
    const region = element?.parentElement;
    if (!element || !region) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    const hide = () => {
      region.removeAttribute("data-cursor-active");
      element.removeAttribute("data-visible");
    };
    const move = (event: PointerEvent) => {
      if (!fine.matches || event.pointerType !== "mouse") { hide(); return; }
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("input, textarea, select, [contenteditable], video, dialog")) { hide(); return; }
      element.style.transform = `translate3d(${event.clientX}px,${event.clientY}px,0)`;
      element.dataset.kind = target?.closest("a, button, summary, [role='button']") ? "action" : "point";
      element.setAttribute("data-visible", "");
      region.setAttribute("data-cursor-active", "");
    };
    region.addEventListener("pointermove", move);
    region.addEventListener("pointerleave", hide);
    window.addEventListener("blur", hide);
    fine.addEventListener("change", hide);
    return () => {
      hide();
      region.removeEventListener("pointermove", move);
      region.removeEventListener("pointerleave", hide);
      window.removeEventListener("blur", hide);
      fine.removeEventListener("change", hide);
    };
  }, []);
  return <div ref={cursor} className={styles.cursor} aria-hidden="true"><span /></div>;
}
