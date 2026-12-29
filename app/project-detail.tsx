"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import EditorialProject from "@/app/editorial-project";
import PortfolioHeader from "@/app/portfolio-header";
import StudioDock, { useCleanPresentation } from "@/app/studio-dock";
import { getPortfolioCache, getPortfolioDraft, isDraftPreview, portfolioHref, storePortfolioCache, storePortfolioDraftCache, subscribePortfolioCache } from "@/app/portfolio-cache";
import ThemePageAccent from "@/app/theme-page-accent";

type Project = { title: string; description: string; color?: string; image?: string; featured?: boolean; technologies?: string[]; role?: string; year?: string; githubUrl?: string; liveUrl?: string; problem?: string; solution?: string; outcome?: string };
type PublicPortfolio = { projects?: Project[]; theme?: "terminal" | "blueprint" | "signal" | "community" | "future"; email?: string; linkedin?: string; instagram?: string; cleanMode?: boolean };
const slug = (title: string) => title.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export default function ProjectDetail({ username, initialPortfolio, initialSlug }: { username?: string; initialPortfolio?: PublicPortfolio | null; initialSlug?: string }) {
  const params = useParams<{ slug: string }>();
  const cached = useSyncExternalStore(subscribePortfolioCache, () => isDraftPreview() ? getPortfolioDraft(username) || getPortfolioCache(username) : getPortfolioCache(username), () => "");
  const [serverProjects, setServerProjects] = useState<Project[] | null>(null);
  const [serverTheme, setServerTheme] = useState<PublicPortfolio["theme"]>();
  const [serverProfile, setServerProfile] = useState<PublicPortfolio | null>(null);
  const [loaded, setLoaded] = useState(Boolean(initialPortfolio));
  const clean = useCleanPresentation(initialPortfolio?.cleanMode || serverProfile?.cleanMode);
  const targetSlug = initialSlug || params.slug;
  useEffect(() => {
    if (initialPortfolio && !isDraftPreview()) return;
    const search = new URLSearchParams({ public: "true" });
    if (username) search.set("username", username);
    if (isDraftPreview()) search.set("preview", "draft");
    void fetch(`/api/portfolio?${search}`).then(response => response.json()).then((data: PublicPortfolio | null) => { if (data) { setServerProfile(data); if (isDraftPreview()) { storePortfolioDraftCache(data, username); setServerProjects(data.projects || []); setServerTheme(data.theme); } else { setServerProjects(data.projects || []); setServerTheme(data.theme); storePortfolioCache(data, username); } } setLoaded(true); }).catch(() => setLoaded(true));
  }, [initialPortfolio, targetSlug, username]);
  let cachedProjects: Project[] = [];
  let cachedTheme: PublicPortfolio["theme"] = undefined;
  let cachedClean = false;
  if (cached) { try { const portfolio = JSON.parse(cached) as PublicPortfolio; cachedProjects = portfolio.projects || []; cachedTheme = portfolio.theme; cachedClean = Boolean(portfolio.cleanMode); } catch { /* Ignore stale browser cache. */ } }
  const draftPreview = isDraftPreview();
  const sourceProjects = draftPreview ? initialPortfolio?.projects || serverProjects || cachedProjects : initialPortfolio?.projects || serverProjects || cachedProjects;
  const project = sourceProjects.find(item => slug(item.title) === targetSlug) || null;
  if (!loaded && !isDraftPreview()) return <main className="portfolio-shell"><div className="paper subpage-content">Opening project…</div></main>;
  if (!project) return <main className="portfolio-shell"><div className="paper subpage-content"><p className="hand">PROJECT NOT FOUND</p><h1>This folder is empty.</h1><Link href={portfolioHref("/projects", username)}>← Browse all projects</Link></div></main>;
  const theme = (initialPortfolio?.theme || serverTheme || cachedTheme) || "terminal";
  const headerProfile = initialPortfolio || serverProfile;
  return <main className={`portfolio-shell portfolio-theme-${theme}${clean ? " portfolio-clean-mode" : ""}`}><div className="paper subpage-paper"><PortfolioHeader username={username} current="projects" linkedin={headerProfile?.linkedin} instagram={headerProfile?.instagram} email={headerProfile?.email}/><ThemePageAccent theme={theme}/><EditorialProject project={project} username={username}/></div><StudioDock publishedClean={initialPortfolio?.cleanMode || serverProfile?.cleanMode || cachedClean}/></main>;
}
