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

export function getPortfolioCache() {
  return localStorage.getItem("varad-published-portfolio") || "";
}

export function getPortfolioDraft() {
  return localStorage.getItem("varad-portfolio") || "";
}

export function isDraftPreview() {
  return new URLSearchParams(window.location.search).get("preview") === "draft";
}

export function portfolioHref(path: string) {
  return typeof window !== "undefined" && isDraftPreview() ? `${path}${path.includes("?") ? "&" : "?"}preview=draft` : path;
}

export function storePortfolioCache(value: unknown) {
  localStorage.setItem("varad-published-portfolio", JSON.stringify(value));
  window.dispatchEvent(new Event("varad-portfolio-cache"));
}
