import { defaultUsername, portfolio } from "@/lib/account-store";
import { artist as fallbackArtist, artworks as fallbackArtworks, categories, type Artwork } from "./data";

function isArtwork(value: unknown): value is Artwork {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<Artwork>;
  return typeof item.slug === "string"
    && typeof item.title === "string"
    && categories.some((category) => category.id === item.category)
    && typeof item.image === "string"
    && (item.image.startsWith("/") || item.image.startsWith("data:image/"));
}

function safeDriveUrl(value: unknown) {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && ["drive.google.com", "docs.google.com"].includes(url.hostname) ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function safeVideoUrl(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return undefined;
  if (value.startsWith("/")) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export async function getArtArchive(usernameInput?: string) {
  const username = usernameInput || await defaultUsername();
  if (!username) return { artworks: fallbackArtworks, artist: fallbackArtist };
  const saved = await portfolio(username, true) as Record<string, unknown> | null;
  const artworkData = saved?.artworks;
  const shelves = Array.isArray(saved?.artShelves) ? saved.artShelves as { name?: unknown; color?: unknown }[] : [];
  const currentArtworks = Array.isArray(artworkData) ? artworkData.filter(isArtwork).map((work) => ({
    ...work,
    shelfColor: (() => {
      const color = shelves.find(shelf => shelf.name === work.shelf?.trim())?.color;
      return typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color) ? color : undefined;
    })(),
    shelf: typeof work.shelf === "string" ? work.shelf.trim().slice(0, 60) : undefined,
    tools: Array.isArray(work.tools) ? work.tools : [],
    description: typeof work.description === "string" ? work.description : "",
    alt: typeof work.alt === "string" ? work.alt : work.title,
    featured: Boolean(work.featured),
    placeholder: Boolean(work.placeholder),
    driveUrl: safeDriveUrl(work.driveUrl),
    videoSrc: safeVideoUrl(work.videoSrc),
  })) : fallbackArtworks;
  const linkedIn = typeof saved?.linkedin === "string" ? saved.linkedin : "";
  const instagram = typeof saved?.instagram === "string" ? saved.instagram : "";
  const socials = [
    linkedIn && { label: "LinkedIn", href: linkedIn },
    instagram && { label: "Instagram", href: instagram },
  ].filter((value): value is { label: string; href: string } => Boolean(value));
  const email = typeof saved?.email === "string" ? saved.email : "";
  return {
    artworks: currentArtworks,
    artist: {
      name: typeof saved?.name === "string" && saved.name ? saved.name : fallbackArtist.name,
      bio: typeof saved?.about === "string" && saved.about ? saved.about : fallbackArtist.bio,
      tools: Array.isArray(saved?.skills) ? saved.skills.filter((item): item is string => typeof item === "string") : fallbackArtist.tools,
      socials,
      contactHref: email ? `mailto:${email}` : fallbackArtist.contactHref,
    },
  };
}

export async function getPublishedArtworks(username?: string): Promise<Artwork[]> {
  return (await getArtArchive(username)).artworks;
}
