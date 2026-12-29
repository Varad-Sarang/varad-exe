"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

export default function NavigationFeedback() {
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [loading, setLoading] = useState(false);

  const clearTimers = useCallback(() => {
    if (revealTimer.current) clearTimeout(revealTimer.current);
    if (safetyTimer.current) clearTimeout(safetyTimer.current);
    revealTimer.current = null;
    safetyTimer.current = null;
  }, []);

  const beginNavigation = useCallback(() => {
    clearTimers();
    setLoading(false);
    revealTimer.current = setTimeout(() => {
      if (document.querySelector(".portfolio-loading")) return;
      setLoading(true);
      safetyTimer.current = setTimeout(() => setLoading(false), 30000);
    }, 420);
  }, [clearTimers]);

  useEffect(() => {
    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      clearTimers();
      setLoading(false);
    }
  }, [clearTimers, pathname]);

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin !== window.location.origin || destination.pathname === window.location.pathname) return;
      beginNavigation();
    }
    function handleHistoryNavigation() {
      if (window.location.pathname !== previousPath.current) beginNavigation();
    }
    document.addEventListener("click", handleClick);
    window.addEventListener("popstate", handleHistoryNavigation);
    return () => {
      document.removeEventListener("click", handleClick);
      window.removeEventListener("popstate", handleHistoryNavigation);
      clearTimers();
    };
  }, [beginNavigation, clearTimers]);

  if (!loading) return null;
  return <div className="navigation-feedback" role="status" aria-live="polite"><span className="navigation-feedback-track"><i/></span><span className="navigation-feedback-label"><i/> Opening page</span></div>;
}
