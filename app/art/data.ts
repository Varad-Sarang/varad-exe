export const categories = [
  { id: "digital-art", label: "Digital art" },
  { id: "photo-edits", label: "Photo edits" },
  { id: "video-edits", label: "Video edits" },
  { id: "posters", label: "Posters" },
] as const;

export type Category = (typeof categories)[number]["id"];
export type ArtShelf = { id: string; name: string; color?: string };

export type Artwork = {
  slug: string;
  title: string;
  category: Category;
  shelf?: string;
  shelfColor?: string;
  year?: string;
  tools: string[];
  role?: string;
  description: string;
  image: string;
  alt: string;
  featured: boolean;
  placeholder: boolean;
  videoSrc?: string;
  before?: string;
  after?: string;
  driveUrl?: string;
};

// Replace each clearly marked entry with your own image, title and project notes.
export const artworks: Artwork[] = [
  { slug: "work-01", title: "Untitled digital artwork", category: "digital-art", tools: [], description: "Add a short description of this work.", image: "/art/placeholders/form.svg", alt: "Placeholder artwork for digital art", featured: false, placeholder: true },
  { slug: "work-02", title: "Untitled motion edit", category: "video-edits", tools: [], description: "Add a short description and video source for this work.", image: "/art/placeholders/signal.svg", alt: "Placeholder artwork for video edits", featured: false, placeholder: true },
  { slug: "work-03", title: "Untitled photo edit", category: "photo-edits", tools: [], description: "Add a short description and before and after images for this work.", image: "/art/placeholders/fold.svg", alt: "Placeholder artwork for a photo edit", featured: false, placeholder: true },
  { slug: "work-04", title: "Untitled poster", category: "posters", tools: [], description: "Add a short description of this poster.", image: "/art/placeholders/type.svg", alt: "Placeholder poster artwork", featured: false, placeholder: true },
  { slug: "work-05", title: "Untitled photo edit", category: "photo-edits", tools: [], description: "Add a short description of this work.", image: "/art/placeholders/grain.svg", alt: "Placeholder artwork for a photo edit", featured: false, placeholder: true },
  { slug: "work-06", title: "Untitled digital artwork", category: "digital-art", tools: [], description: "Add a short description of this work.", image: "/art/placeholders/orbit.svg", alt: "Placeholder artwork for digital art", featured: false, placeholder: true },
];

export const artist = {
  name: "Varad",
  bio: "Artist biography goes here. Introduce your practice, influences, and the kind of work you make.",
  tools: [] as string[],
  socials: [] as { label: string; href: string }[],
  contactHref: "/contact",
};

export function categoryLabel(id: Category) {
  return categories.find((category) => category.id === id)?.label ?? id;
}
