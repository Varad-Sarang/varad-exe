"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { getPortfolioCache, getPortfolioDraft, isDraftPreview, portfolioHref, storePortfolioCache, storePortfolioDraftCache, subscribePortfolioCache } from "@/app/portfolio-cache";

type Project = { title: string; description: string; color: string; featured: boolean; image?: string; technologies?: string[]; role?: string; year?: string; githubUrl?: string; liveUrl?: string };
type Portfolio = { name: string; role: string; intro: string; about: string; skills: string[]; profilePhoto?: string; email?: string; linkedin?: string; instagram?: string; resumeName?: string; resumeData?: string; creatives?: { title: string; image: string }[]; theme?: "terminal" | "blueprint" | "signal" | "community" | "future"; projects: Project[] };
const starter: Portfolio = {
  name: "VARAD", role: "Developer & creative technologist", intro: "I build thoughtful software that feels a little more human.",
  theme: "terminal",
  about: "I’m a developer who gets excited about turning complex ideas into useful, carefully made products. I care about the details, the edge cases, and shipping work that makes someone’s day easier.",
  skills: ["TypeScript", "React", "Next.js", "Creative coding"],
  projects: [
    { title: "Tandem", description: "From ‘who owes who’ to money that finally feels shared.", color: "ink", featured: true },
    { title: "Forge", description: "Getting a new engineer from day one to shipping without the panic.", color: "yellow", featured: true },
    { title: "Goodkind", description: "A little more good in the everyday routine.", color: "blue", featured: false },
  ],
};

function getPortfolioSnapshot(username?: string) { return isDraftPreview() ? getPortfolioDraft(username) || getPortfolioCache(username) : getPortfolioCache(username); }

function ThemeDetails({ theme, role, name }: { theme: NonNullable<Portfolio["theme"]>; role: string; name: string }) {
  if (theme === "terminal") return <div className="theme-hero terminal-console" aria-label="Terminal introduction">
    <div className="terminal-console-bar"><span className="terminal-lights"><i/><i/><i/></span><b>varad@portfolio:~</b><span>LIVE SESSION</span></div>
    <div className="terminal-command"><i>$</i><span>whoami</span><b>{name.toLowerCase()} <em>{"//"}</em> {role.toLowerCase()}</b><span className="terminal-cursor"/></div>
    <div className="terminal-readout"><span>BUILD STATUS</span><b><i/> AVAILABLE</b><div><i/></div><span>READY TO SHIP</span></div>
  </div>;
  if (theme === "blueprint") return <div className="theme-hero blueprint-drawing" aria-label="Blueprint drawing details">
    <span className="blueprint-caption">FIG. 01 <i/> SYSTEMS / INTERACTION / CODE</span>
    <div className="blueprint-crosshair crosshair-one">+</div><div className="blueprint-crosshair crosshair-two">+</div>
    <div className="blueprint-orbit"><i/><i/><b>{name.slice(0, 1).toUpperCase()}</b></div>
    <span className="blueprint-coordinate coordinate-one">X 042.18 / Y 018.06</span><span className="blueprint-coordinate coordinate-two">{role.toUpperCase()} · 001</span>
  </div>;
  if (theme === "signal") return <div className="theme-hero signal-console" aria-label="Animated signal display">
    <div className="signal-console-top"><span>TRANSMISSION / 001</span><span><i/> SIGNAL ACTIVE</span></div>
    <div className="signal-wave"><svg viewBox="0 0 800 72" preserveAspectRatio="none" aria-hidden="true"><path d="M0 36h85l17-25 22 51 24-39 18 13h70l17-16 19 30 18-22h91l22 8 22-20 22 39 22-30h90l18 12 21-26 23 50 17-36h80l20 11 20-11h82"/><path d="M0 36h800" className="signal-baseline"/></svg></div>
    <div className="signal-marquee"><div className="signal-marquee-track"><span>DESIGN / BUILD / DEPLOY&nbsp; · &nbsp;{role.toUpperCase()}&nbsp; · &nbsp;</span><span>DESIGN / BUILD / DEPLOY&nbsp; · &nbsp;{role.toUpperCase()}&nbsp; · &nbsp;</span></div></div>
  </div>;
  if (theme === "community") return <div className="theme-hero community-stage" aria-label="Pixel community interface">
    <div className="community-meta"><span>COMMUNITY <i>× × ×</i></span><span>BUILD TOGETHER · SHIP IN PUBLIC</span></div>
    <div className="pixel-earth" aria-hidden="true"><i/><b/><em/></div><div className="community-window"><span>COMMUNITY / {name.toUpperCase()}</span><div className="community-window-body"><b>OPEN SOURCE<br/>ENERGY.</b><small>{role.toUpperCase()} · CONNECT / COLLABORATE / CREATE</small></div></div>
    <div className="community-float community-float-a">{`{ JOIN THE NETWORK }`}</div><div className="community-float community-float-b">01 / BUILD IN PUBLIC</div>
  </div>;
  return <div className="theme-hero future-stage" aria-label="Cinematic future interface">
    <div className="future-overline"><span>INTELLIGENCE / HUMANITY</span><span>SYS. STATUS <i/></span></div><div className="future-headline"><span>BUILDING</span><b>THE FUTURE</b></div><div className="future-orb" aria-hidden="true"><i/><b/><em/></div>
    <div className="future-metric future-metric-one"><b>300<span>+</span></b><small>IDEAS SHIPPED</small></div><div className="future-metric future-metric-two"><b>98<span>%</span></b><small>DETAILS MATTER</small></div><div className="future-caption">{role.toUpperCase()}<br/>DESIGN × CODE × CURIOSITY</div>
  </div>;
}

export default function PortfolioHome({ username, initialPortfolio }: { username?: string; initialPortfolio?: Portfolio | null }) {
  const saved = useSyncExternalStore(subscribePortfolioCache, () => getPortfolioSnapshot(username), () => "");
  useEffect(() => {
    const search = new URLSearchParams({ public: "true" });
    if (username) search.set("username", username);
    if (isDraftPreview()) search.set("preview", "draft");
    void fetch(`/api/portfolio?${search}`).then(response => response.json()).then((portfolio: Portfolio | null) => {
      if (portfolio && !isDraftPreview()) storePortfolioCache(portfolio, username);
      else if (portfolio) {
        storePortfolioDraftCache(portfolio, username);
      }
    }).catch(() => undefined);
  }, [username]);
  const data: Portfolio = initialPortfolio ? { ...starter, ...initialPortfolio } : saved ? { ...starter, ...JSON.parse(saved) as Partial<Portfolio> } : starter;
  const email = data.email || "hello@varad.exe";
  const projects = data.projects.filter(project => project.featured);
  const projectTabs = projects.length ? projects : data.projects;
  const [activeProjectIndex, setActiveProjectIndex] = useState(0);
  const activeProject = projectTabs[activeProjectIndex] ?? projectTabs[0];
  const theme = data.theme || "terminal";
  return (
    <main className={`portfolio-shell portfolio-theme-${theme}`}>
      <div className="paper">
        <header className="topbar">
          <Link className="brand-mark" href="#top" aria-label="Home">V<span>&gt;</span></Link>
          <nav className="main-nav" aria-label="Main navigation">
            <Link className="nav-current" href={portfolioHref("/", username)}><span>01</span> HOME</Link><Link href={portfolioHref("/about", username)}><span>02</span> ABOUT</Link><Link href={portfolioHref("/projects", username)}><span>03</span> PROJECTS</Link><Link href={portfolioHref("/playground", username)}><span>04</span> LAB</Link>
          </nav>
          <div className="social-dots">{data.linkedin && <a aria-label="LinkedIn" href={data.linkedin.startsWith("http") ? data.linkedin : `https://${data.linkedin}`}>in</a>}{data.instagram && <a aria-label="Instagram" href={data.instagram.startsWith("http") ? data.instagram : `https://${data.instagram}`}>◎</a>}<a aria-label="Email" href={`mailto:${email}`}>✉</a></div>
          <Link className="contact-nav" href={portfolioHref("/contact", username)}>CONTACT ↗</Link>
        </header>
        <section className="hero" id="top">
          <div className="hero-kickers"><span className="tech-chip"><i>01</i> BUILD / SHIP / ITERATE</span><span className="tech-chip"><i>↗</i> OPEN TO GOOD PROBLEMS</span></div>
          <ThemeDetails theme={theme} name={data.name} role={data.role}/>
          <p className="hand tiny">developer.profile()</p>
          <div className="name-frame"><h1>{data.name}</h1></div>
          <div className="hero-labels"><span className="role-chip">{data.role}</span><span className="availability"><i /> AVAILABLE FOR SELECT PROJECTS</span><span className="location-chip">Mumbai / IN</span></div>
          <div className="hero-copy"><span className="hero-index">&lt;01&gt;</span><h2>{data.intro}</h2><span className="hero-index">&lt;/&gt;</span></div>
          <a className="primary-button" href={`mailto:${email}`}><span>↗</span> LET’S TALK</a>
          <a className="scroll-cue" href="#about">SCROLL A LITTLE <span>↓</span></a>
        </section>
        <section className="about-section" id="about">
          <p className="hand section-label">{"// ABOUT / 01"}</p>
          <div className="about-heading"><span>01</span><h2>how I work</h2><span>↘</span></div>
          <div className="about-content">
            <figure className="taped-photo portrait-photo"><div className="portrait-art" style={data.profilePhoto ? { backgroundImage: `url(${data.profilePhoto})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}>{!data.profilePhoto && <><div className="sun"/><div className="person-head"/><div className="person-body"/></>}</div><figcaption>VARAD / SOFTWARE ENGINEER</figcaption></figure>
            <div className="about-copy"><p className="paragraph-hand">{data.about}</p><div className="skill-tags">{data.skills.map((skill, i) => <span className={`skill skill-${i % 4}`} key={skill}>{skill}<i> ↗</i></span>)}</div></div>
            <figure className="taped-photo desk-photo"><div className="desk-art"><div className="monitor"/><div className="desk-line"/><div className="plant">&lt;/&gt;</div></div><figcaption>DEV ENV / LOCAL</figcaption></figure>
          </div>
        </section>
        <section className="work-section" id="work">
          <div className="section-topline"><p className="hand">{"// SELECTED WORK"}</p><span>PROJECTS / 2024—26</span></div>
          {projectTabs.length > 0 && <>
            <div className="project-tabs" role="tablist" aria-label="Selected projects" onKeyDown={event => {
              if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                event.preventDefault();
                const direction = event.key === "ArrowRight" ? 1 : -1;
                const nextIndex = (activeProjectIndex + direction + projectTabs.length) % projectTabs.length;
                setActiveProjectIndex(nextIndex);
                requestAnimationFrame(() => document.getElementById(`project-tab-${nextIndex}`)?.focus());
              }
            }}>
              {projectTabs.map((project, index) => <button id={`project-tab-${index}`} className={`project-tab ${activeProjectIndex === index ? "is-active" : ""}`} type="button" role="tab" aria-selected={activeProjectIndex === index} aria-controls="project-panel" tabIndex={activeProjectIndex === index ? 0 : -1} key={`${project.title}-${index}`} onClick={() => setActiveProjectIndex(index)}><span className="folder-glyph" aria-hidden="true">▰</span><span className="tab-caption">PROJECT {String(index + 1).padStart(2, "0")}</span><b title={project.title}>{project.title}</b></button>)}
            </div>
            {activeProject && <div className="project-stack"><article className={`project-card project-${activeProject.color}`} role="tabpanel" id="project-panel" aria-labelledby={`project-tab-${activeProjectIndex}`} key={activeProject.title}>
              <div className="project-info"><span className="project-date">FEATURED / {String(activeProjectIndex + 1).padStart(2, "0")}{activeProject.year ? ` · ${activeProject.year}` : ""}</span><h3>{activeProject.title}</h3><p>{activeProject.description}</p>{(activeProject.technologies?.length || activeProject.role) && <div className="project-techline">{activeProject.role && <span>{activeProject.role}</span>}{activeProject.technologies?.slice(0, 5).map(tech => <span className="project-tech-chip" key={tech}>{tech}</span>)}</div>}<div className="project-action-row"><Link href={portfolioHref(`/projects/${encodeURIComponent(activeProject.title.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""))}`, username)}>VIEW CASE STUDY ↗</Link>{activeProject.githubUrl && /^https?:\/\//i.test(activeProject.githubUrl) && <a href={activeProject.githubUrl} target="_blank" rel="noreferrer">GITHUB ↗</a>}{activeProject.liveUrl && /^https?:\/\//i.test(activeProject.liveUrl) && <a href={activeProject.liveUrl} target="_blank" rel="noreferrer">LIVE DEMO ↗</a>}</div></div>
              <div className={`project-visual visual-${activeProjectIndex % 3}`}>{activeProject.image ? <Image src={activeProject.image} alt={`${activeProject.title} project preview`} fill sizes="(max-width: 700px) 92vw, 600px" unoptimized/> : <><div className="device"><div className="device-top"><span>10:38</span><span>•••</span></div><div className="device-title">{activeProjectIndex === 0 ? "Split bill" : "Your next big thing"}</div><div className="device-amount">{activeProjectIndex === 0 ? "$142.00" : "Let’s make it."}</div><div className="device-row"><i/><i/><i/><i/></div><div className="device-button">{activeProjectIndex === 0 ? "Send request" : "Get started"}</div></div><div className="visual-note">{activeProjectIndex === 0 ? "made for sharing" : "a better first day"}</div></>}</div>
            </article></div>}
          </>}
          {!!data.creatives?.length && <section className="creative-section" aria-labelledby="creative-heading"><div className="section-topline"><p className="hand" id="creative-heading">{"// LAB / EXPERIMENTS"}</p><span>PLAYGROUND · {String(data.creatives.length).padStart(2, "0")} ITEMS</span></div><div className="creative-gallery">{data.creatives.map((item, i) => <figure className="creative-tile" key={`${i}-${item.title}`}><div className="creative-image"><Image src={item.image} alt={item.title} fill sizes="(max-width: 700px) 90vw, 340px" unoptimized/></div><figcaption><span>EXP / {String(i + 1).padStart(2, "0")}</span><b>{item.title}</b><i>↗</i></figcaption></figure>)}</div></section>}
          <div className="more-work" id="playground"><span className="more-work-prompt">&gt;_</span><div><b>More in the lab.</b><p>Small experiments, systems, and things I’m learning.</p></div><Link href={portfolioHref("/playground", username)}>OPEN PLAYGROUND ↗</Link>{data.resumeData && <a href={data.resumeData} download={data.resumeName || "resume.pdf"}>RÉSUMÉ ↗</a>}</div>
        </section>
        <footer className="footer"><a className="footer-spark" href="#top">V&gt;</a><span>BUILT WITH INTENT · © 2026</span><a href={`mailto:${email}`}>SAY HELLO ↗</a></footer>
      </div>
      <Link className="manage-link" href="/admin"><span>&gt;_</span> Open studio <b>↗</b></Link>
    </main>
  );
}
