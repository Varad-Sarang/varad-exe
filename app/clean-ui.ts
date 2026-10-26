const STORAGE_KEY = "varad-clean-ui";
const EVENT = "varad-clean-ui";

export type CleanOverride = "on" | "off" | "";

function readOverride(): CleanOverride {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "on" || value === "off" ? value : "";
  } catch {
    return "";
  }
}

export function getCleanOverride() {
  return readOverride();
}

export function setCleanOverride(value: CleanOverride) {
  try {
    if (value) localStorage.setItem(STORAGE_KEY, value);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* Browser storage can be unavailable. */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeCleanOverride(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function isCleanMode(published?: boolean) {
  const override = readOverride();
  if (override === "on") return true;
  if (override === "off") return false;
  return Boolean(published);
}
