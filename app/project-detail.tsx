"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { getPortfolioCache, getPortfolioDraft, isDraftPreview, portfolioHref, storePortfolioCache, subscribePortfolioCache } from "@/app/portfolio-cache";
import ThemePageAccent from "@/app/theme-page-accent";

type Project = { title: string; description: string; color?: string; image?: string; featured?: boolean };
type PublicPortfolio = { projects?: Project[]; theme?: "terminal" | "blueprint" | "signal" | "community" | "future" };
const slug = (title: string) => title.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export default function ProjectDetail() {
  const params = useParams<{ slug: string }>();
  const cached = useSyncExternalStore(subscribePortfolioCache, () => isDraftPreview() ? getPortfolioDraft() || getPortfolioCache() : getPortfolioCache(), () => "");
  const [serverProjects, setServerProjects] = useState<Project[] | null>(null);
  const [serverTheme, setServerTheme] = useState<PublicPortfolio["theme"]>();
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (isDraftPreview()) return;
    void fetch("/api/portfolio?public=true").then(response => response.json()).then((data: PublicPortfolio | null) => { if (data) { setServerProjects(data.projects || []); setServerTheme(data.theme); storePortfolioCache(data); } setLoaded(true); }).catch(() => setLoaded(true));
  }, [params.slug]);
  let cachedProjects: Project[] = [];
  let cachedTheme: PublicPortfolio["theme"] = undefined;
  if (cached) { try { const portfolio = JSON.parse(cached) as PublicPortfolio; cachedProjects = portfolio.projects || []; cachedTheme = portfolio.theme; } catch { /* Ignore stale browser cache. */ } }
  const project = (serverProjects || cachedProjects).find(item => slug(item.title) === params.slug) || null;
  if (!loaded && !isDraftPreview()) return <main className="portfolio-shell"><div className="paper subpage-content">Opening project…</div></main>;
  if (!project) return <main className="portfolio-shell"><div className="paper subpage-content"><p className="hand">PROJECT NOT FOUND</p><h1>This folder is empty.</h1><Link href="/projects">← Browse all projects</Link></div></main>;
  const theme = serverTheme || cachedTheme || "terminal";
  return <main className={`portfolio-shell portfolio-theme-${theme}`}><div className="paper subpage-paper"><header className="topbar"><Link className="brand-mark" href={portfolioHref("/")}>V<span>&gt;</span></Link><nav className="main-nav"><Link href={portfolioHref("/")}>HOME</Link><Link href={portfolioHref("/about")}>ABOUT</Link><Link className="nav-current" href={portfolioHref("/projects")}>PROJECTS</Link><Link href={portfolioHref("/playground")}>LAB</Link></nav><Link className="contact-nav" href={portfolioHref("/contact")}>CONTACT ↗</Link></header><ThemePageAccent theme={theme}/><article className="project-detail"><p className="hand"><Link href={portfolioHref("/projects")}>PROJECTS</Link> / CASE FILE</p><h1>{project.title}</h1><p className="project-detail-lede">{project.description}</p><div className={`project-detail-art project-${project.color || "ink"}`} style={project.image ? { backgroundImage: `url(${project.image})` } : undefined}><span>CASE STUDY · {project.featured ? "FEATURED WORK" : "SELECTED WORK"}</span>{!project.image && <b>{project.title}</b>}</div><div className="project-detail-note"><div><span>01 / OVERVIEW</span><p>{project.description}</p></div><div><span>02 / MORE WORK</span><Link href={portfolioHref("/projects")}>Browse other projects ↗</Link></div></div><footer className="subpage-footer"><Link href={portfolioHref("/projects")}>← All projects</Link><Link href={portfolioHref("/contact")}>Start a conversation ↗</Link></footer></article></div></main>;
}
