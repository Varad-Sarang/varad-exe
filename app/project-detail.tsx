"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { getPortfolioCache, getPortfolioDraft, isDraftPreview, portfolioHref, storePortfolioCache, storePortfolioDraftCache, subscribePortfolioCache } from "@/app/portfolio-cache";
import ThemePageAccent from "@/app/theme-page-accent";

type Project = { title: string; description: string; color?: string; image?: string; featured?: boolean; technologies?: string[]; role?: string; year?: string; githubUrl?: string; liveUrl?: string; problem?: string; solution?: string; outcome?: string };
type PublicPortfolio = { projects?: Project[]; theme?: "terminal" | "blueprint" | "signal" | "community" | "future" };
const slug = (title: string) => title.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export default function ProjectDetail({ username, initialPortfolio, initialSlug }: { username?: string; initialPortfolio?: PublicPortfolio | null; initialSlug?: string }) {
  const params = useParams<{ slug: string }>();
  const cached = useSyncExternalStore(subscribePortfolioCache, () => isDraftPreview() ? getPortfolioDraft(username) || getPortfolioCache(username) : getPortfolioCache(username), () => "");
  const [serverProjects, setServerProjects] = useState<Project[] | null>(null);
  const [serverTheme, setServerTheme] = useState<PublicPortfolio["theme"]>();
  const [loaded, setLoaded] = useState(Boolean(initialPortfolio));
  const targetSlug = initialSlug || params.slug;
  useEffect(() => {
    if (initialPortfolio && !isDraftPreview()) return;
    const search = new URLSearchParams({ public: "true" });
    if (username) search.set("username", username);
    if (isDraftPreview()) search.set("preview", "draft");
    void fetch(`/api/portfolio?${search}`).then(response => response.json()).then((data: PublicPortfolio | null) => { if (data) { if (isDraftPreview()) { storePortfolioDraftCache(data, username); setServerProjects(data.projects || []); setServerTheme(data.theme); } else { setServerProjects(data.projects || []); setServerTheme(data.theme); storePortfolioCache(data, username); } } setLoaded(true); }).catch(() => setLoaded(true));
  }, [initialPortfolio, targetSlug, username]);
  let cachedProjects: Project[] = [];
  let cachedTheme: PublicPortfolio["theme"] = undefined;
  if (cached) { try { const portfolio = JSON.parse(cached) as PublicPortfolio; cachedProjects = portfolio.projects || []; cachedTheme = portfolio.theme; } catch { /* Ignore stale browser cache. */ } }
  const draftPreview = isDraftPreview();
  const sourceProjects = draftPreview ? initialPortfolio?.projects || serverProjects || cachedProjects : initialPortfolio?.projects || serverProjects || cachedProjects;
  const project = sourceProjects.find(item => slug(item.title) === targetSlug) || null;
  if (!loaded && !isDraftPreview()) return <main className="portfolio-shell"><div className="paper subpage-content">Opening project…</div></main>;
  if (!project) return <main className="portfolio-shell"><div className="paper subpage-content"><p className="hand">PROJECT NOT FOUND</p><h1>This folder is empty.</h1><Link href={portfolioHref("/projects", username)}>← Browse all projects</Link></div></main>;
  const theme = (initialPortfolio?.theme || serverTheme || cachedTheme) || "terminal";
  return <main className={`portfolio-shell portfolio-theme-${theme}`}><div className="paper subpage-paper"><header className="topbar"><Link className="brand-mark" href={portfolioHref("/", username)}>V<span>&gt;</span></Link><nav className="main-nav"><Link href={portfolioHref("/", username)}>HOME</Link><Link href={portfolioHref("/about", username)}>ABOUT</Link><Link className="nav-current" href={portfolioHref("/projects", username)}>PROJECTS</Link><Link href={portfolioHref("/playground", username)}>LAB</Link></nav><Link className="contact-nav" href={portfolioHref("/contact", username)}>CONTACT ↗</Link></header><ThemePageAccent theme={theme}/><article className="project-detail"><p className="hand"><Link href={portfolioHref("/projects", username)}>PROJECTS</Link> / CASE FILE</p><h1>{project.title}</h1><p className="project-detail-lede">{project.description}</p><div className="project-facts">{project.role && <span><small>ROLE</small>{project.role}</span>}{project.year && <span><small>YEAR</small>{project.year}</span>}{project.technologies?.length ? <span><small>STACK</small>{project.technologies.join(" · ")}</span> : null}</div><div className="project-detail-links">{project.githubUrl && /^https?:\/\//i.test(project.githubUrl) && <a href={project.githubUrl} target="_blank" rel="noreferrer">⌘ SOURCE CODE ↗</a>}{project.liveUrl && /^https?:\/\//i.test(project.liveUrl) && <a href={project.liveUrl} target="_blank" rel="noreferrer">↗ OPEN LIVE PROJECT</a>}<Link href={portfolioHref("/contact", username)}>✳ DISCUSS A SIMILAR BUILD</Link></div><div className={`project-detail-art project-${project.color || "ink"}`} style={project.image ? { backgroundImage: `url(${project.image})` } : undefined}><span>CASE STUDY · {project.featured ? "FEATURED WORK" : "SELECTED WORK"}</span>{!project.image && <b>{project.title}</b>}</div><div className="project-detail-note"><div><span>01 / OVERVIEW</span><p>{project.description}</p></div><div><span>02 / MORE WORK</span><Link href={portfolioHref("/projects", username)}>Browse other projects ↗</Link></div></div>{(project.problem || project.solution || project.outcome) && <div className="project-story">{project.problem && <section><span>03 / THE CHALLENGE</span><p>{project.problem}</p></section>}{project.solution && <section><span>04 / THE BUILD</span><p>{project.solution}</p></section>}{project.outcome && <section><span>05 / OUTCOME & LEARNINGS</span><p>{project.outcome}</p></section>}</div>}<footer className="subpage-footer"><Link href={portfolioHref("/projects", username)}>← All projects</Link><Link href={portfolioHref("/contact", username)}>Start a conversation ↗</Link></footer></article></div></main>;
}
