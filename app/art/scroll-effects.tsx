"use client";

import { useEffect } from "react";

export default function ArtScrollEffects() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-art-root]");
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;

    root.dataset.scrollReady = "true";
    let sequence = 0;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        (entry.target as HTMLElement).dataset.revealState = "visible";
        observer.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -7% 0px", threshold: 0.08 });

    const observe = (node: Element) => {
      if (!(node instanceof HTMLElement) || node.dataset.revealState) return;
      node.dataset.revealState = "waiting";
      node.style.setProperty("--art-reveal-delay", `${(sequence % 5) * 65}ms`);
      sequence += 1;
      observer.observe(node);
    };

    const collect = (scope: ParentNode) => {
      if (scope instanceof Element && scope.matches("[data-art-reveal]")) observe(scope);
      scope.querySelectorAll("[data-art-reveal]").forEach(observe);
    };

    collect(root);
    const mutations = new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach((node) => {
        if (node instanceof Element) collect(node);
      }));
    });
    mutations.observe(root, { childList: true, subtree: true });

    return () => {
      mutations.disconnect();
      observer.disconnect();
      delete root.dataset.scrollReady;
    };
  }, []);

  return null;
}
