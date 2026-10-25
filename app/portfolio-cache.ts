export function subscribePortfolioCache(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("varad-portfolio-cache", callback);
  window.addEventListener("varad-draft-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("varad-portfolio-cache", callback);
    window.removeEventListener("varad-draft-change", callback);
  };
}

function portfolioKey(username?: string) { return username ? `varad-published-portfolio:${username}` : "varad-published-portfolio"; }
function draftKey(username?: string) { return username ? `varad-portfolio:${username}` : "varad-portfolio"; }

export function getPortfolioCache(username?: string) {
  try { return localStorage.getItem(portfolioKey(username)) || ""; } catch { return ""; }
}

export function getPortfolioDraft(username?: string) {
  try { return localStorage.getItem(draftKey(username)) || ""; } catch { return ""; }
}

export function isDraftPreview() {
  return new URLSearchParams(window.location.search).get("preview") === "draft";
}

export function portfolioHref(path: string, username?: string) {
  const href = username ? `/${encodeURIComponent(username)}${path === "/" ? "" : path}` : path;
  return typeof window !== "undefined" && isDraftPreview() ? `${href}${href.includes("?") ? "&" : "?"}preview=draft` : href;
}

export function storePortfolioCache(value: unknown, username?: string) {
  try { localStorage.setItem(portfolioKey(username), JSON.stringify(value)); } catch {
    // Browser storage is only a cache; the server response remains usable without it.
  }
  window.dispatchEvent(new Event("varad-portfolio-cache"));
}

export function storePortfolioDraftCache(value: unknown, username?: string) {
  try { localStorage.setItem(draftKey(username), JSON.stringify(value)); } catch {
    // Draft preview can still use the response held in memory when storage is full.
  }
  window.dispatchEvent(new Event("varad-draft-change"));
}
