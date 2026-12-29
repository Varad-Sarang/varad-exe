export function artPath(username?: string, suffix = "") {
  return username ? `/${encodeURIComponent(username)}/art${suffix}` : `/art${suffix}`;
}
