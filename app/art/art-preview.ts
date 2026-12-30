// Account media IDs are immutable. Other sources retain their existing URL.
export function artworkPreview(source: string) {
  if (source.startsWith("/api/library-image?")) return `${source}&preview=1`;
  if (!source.startsWith("/api/media?")) return source;
  const url = new URL(source, "https://local.invalid");
  if (!url.searchParams.has("id") || !url.searchParams.has("username")) return source;
  url.searchParams.set("preview", "1");
  return `${url.pathname}${url.search}`;
}
