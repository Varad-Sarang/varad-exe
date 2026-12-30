"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import PortfolioHeader from "@/app/portfolio-header";
import ThemePageAccent from "@/app/theme-page-accent";
import StudioDock, { useCleanPresentation } from "@/app/studio-dock";
import { getPortfolioCache, isDraftPreview, portfolioHref, storePortfolioCache, storePortfolioDraftCache } from "@/app/portfolio-cache";
import { servicePackages as defaultServicePackages, type ServicePackage } from "@/app/paid-works/packages";

type Project = { title: string; description: string; image?: string; technologies?: string[]; liveUrl?: string; githubUrl?: string };
type Portfolio = { name: string; role: string; email: string; linkedin?: string; instagram?: string; theme?: "terminal" | "blueprint" | "signal" | "community" | "future"; cleanMode?: boolean; projects: Project[]; creatives: { title: string; image: string }[]; servicePackages?: ServicePackage[] };
const defaults: Portfolio = { name: "VARAD", role: "Developer & creative technologist", email: "", projects: [], creatives: [], servicePackages: defaultServicePackages, theme: "terminal" };

export default function PaidWorksPage({ username, initialPortfolio }: { username?: string; initialPortfolio?: Partial<Portfolio> | null }) {
  const [data, setData] = useState<Portfolio>(() => ({ ...defaults, ...initialPortfolio }));
  const [openId, setOpenId] = useState<string | null>(null);
  const [booking, setBooking] = useState<ServicePackage | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (initialPortfolio) {
      const next = { ...defaults, ...initialPortfolio };
      queueMicrotask(() => setData(next));
      if (!isDraftPreview()) storePortfolioCache(next, username);
      return;
    }
    const cached = getPortfolioCache(username);
    if (cached) { try { const next = { ...defaults, ...JSON.parse(cached) }; queueMicrotask(() => setData(next)); } catch { /* Ignore stale cache and load from the server. */ } }
    const query = new URLSearchParams({ public: "true" });
    if (username) query.set("username", username);
    if (isDraftPreview()) query.set("preview", "draft");
    void fetch(`/api/portfolio?${query}`).then(response => response.ok ? response.json() : null).then((value: Partial<Portfolio> | null) => {
      if (!value) return;
      const next = { ...defaults, ...value };
      setData(next);
      if (isDraftPreview()) storePortfolioDraftCache(next, username); else storePortfolioCache(next, username);
    }).catch(() => undefined);
  }, [initialPortfolio, username]);

  const clean = useCleanPresentation(data.cleanMode);
  const packages = data.servicePackages ?? defaultServicePackages;
  const href = (path: string) => portfolioHref(path, username);
  const openBooking = (item: ServicePackage) => { setBooking(item); setSent(false); };
  const submitEnquiry = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!booking || !data.email) return;
    const form = new FormData(event.currentTarget);
    const message = [
      `Hi ${data.name}, I’d like to enquire about your ${booking.category} service.`,
      `Package: ${booking.title} (${booking.price})`,
      `Name: ${form.get("name")}`, `Email: ${form.get("email")}`,
      `Project description: ${form.get("description")}`, `Budget: ${form.get("budget") || "Not specified"}`,
      `Expected deadline: ${form.get("deadline") || "Flexible"}`, `Reference links: ${form.get("references") || "None yet"}`,
    ].join("\n");
    window.location.href = `mailto:${data.email}?subject=${encodeURIComponent(`Project enquiry — ${booking.title}`)}&body=${encodeURIComponent(message)}`;
    setSent(true);
  };

  return <main className={`portfolio-shell portfolio-theme-${data.theme || "terminal"}${clean ? " portfolio-clean-mode" : ""}`}>
    <div className="paper subpage-paper paid-works-paper">
      <PortfolioHeader username={username} current="paid-works" linkedin={data.linkedin} instagram={data.instagram} email={data.email}/>
      <ThemePageAccent theme={data.theme || "terminal"}/>
      <div className="subpage-content paid-works-content">
        <p className="hand">{data.name} / CREATIVE SERVICES</p>
        <div className="paid-works-intro"><div><span className="paid-kicker">AVAILABLE FOR SELECT PROJECTS</span><h1>Let’s Make Something Worth Remembering.</h1><p className="subpage-lede">From cinematic edits to fully functional websites, explore my creative services, packages, and pricing.</p></div><div className="paid-manifest"><span>DIRECTORY</span><b>PAID_WORKS/</b><small>2 SERVICE FOLDERS · {String(packages.length).padStart(2,"0")} PACKAGES</small></div></div>

        {(["Video Editing", "Website Development"] as const).map((category, categoryIndex) => {
          const items = packages.filter(item => item.category === category);
          const folder = categoryIndex === 0 ? "VIDEO_EDITING" : "WEB_DEVELOPMENT";
          return <section className="service-directory" key={category} aria-labelledby={`service-${categoryIndex}`}>
            <header className="service-directory-head"><div><span className="paid-kicker">DIRECTORY / {String(categoryIndex + 1).padStart(2,"0")}</span><h2 id={`service-${categoryIndex}`}>{category}</h2></div><span className="service-folder-count">{String(items.length).padStart(2,"0")} ITEMS</span></header>
            <div className="service-folder-bar"><span className="folder-icon" aria-hidden="true">▰</span><b>{folder}/</b><small>{items.length} packages · starting prices in INR</small></div>
            <div className="service-file-list">{items.length ? items.map((item, index) => {
              const expanded = openId === item.id;
              return <article className={`service-file${expanded ? " service-file-open" : ""}`} key={item.id}>
                <button className="service-file-trigger" type="button" aria-expanded={expanded} onClick={() => setOpenId(expanded ? null : item.id)}>
                  <span className="service-file-index">{String(index + 1).padStart(2,"0")}</span><span className="service-file-mark" aria-hidden="true">▰</span><span className="service-file-name"><b>{item.title}</b><small>{item.summary}</small></span><span className="service-file-price">{item.price}</span><span className="service-file-chevron" aria-hidden="true">{expanded ? "−" : "+"}</span>
                </button>
                <div className="service-file-details" hidden={!expanded}>
                  <div className="package-spec"><span className="paid-kicker">INCLUDED / DELIVERABLES</span><ul>{item.includes.map(feature => <li key={feature}>{feature}</li>)}</ul><p className="price-disclaimer">Starting price only. Final quote depends on scope, source material, complexity, revisions, and delivery needs.</p>{categoryIndex === 1 && <p className="price-disclaimer">Hosting, domains, third-party subscriptions, and additional integrations may be charged separately.</p>}</div>
                  <div className="package-actions"><button type="button" className="paid-primary" onClick={() => openBooking(item)}>BOOK THIS PACKAGE <span>↗</span></button><a href="#selected-work">VIEW RELATED WORK ↓</a></div>
                </div>
              </article>;
            }) : <p className="paid-empty">No packages in this folder yet.</p>}</div>
          </section>;
        })}

        <section className="paid-selected-work" id="selected-work"><header className="service-directory-head"><div><span className="paid-kicker">SELECTED WORK / EXISTING PORTFOLIO</span><h2>Related projects</h2></div><Link href={href("/projects")}>ALL PROJECTS ↗</Link></header>
          {data.projects.length ? <div className="paid-project-grid">{data.projects.map((project, index) => <article className="paid-project" key={`${project.title}-${index}`}><Link href={href(`/projects/${encodeURIComponent(project.title.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""))}`)} className="paid-project-preview">{project.image ? <Image src={project.image} alt={`${project.title} project screenshot`} fill sizes="(max-width: 640px) 90vw, 420px" unoptimized/> : <span>PROJECT / {String(index+1).padStart(2,"0")}</span>}</Link><div className="paid-project-copy"><h3>{project.title}</h3><p>{project.description}</p>{project.technologies?.length ? <div className="paid-stack">{project.technologies.slice(0,5).map(tech => <span key={tech}>{tech}</span>)}</div> : null}<div className="paid-project-links">{project.liveUrl && /^https?:\/\//i.test(project.liveUrl) && <a href={project.liveUrl} target="_blank" rel="noreferrer">LIVE ↗</a>}{project.githubUrl && /^https?:\/\//i.test(project.githubUrl) && <a href={project.githubUrl} target="_blank" rel="noreferrer">SOURCE ↗</a>}</div></div></article>)}</div> : <p className="paid-empty">No published project examples yet. Work samples added to the portfolio will appear here automatically.</p>}
          {data.creatives.length > 0 && <div className="paid-creative-strip"><span className="paid-kicker">EXPERIMENTS / VISUAL WORK</span><div>{data.creatives.slice(0,4).map((work,index) => <figure key={`${work.title}-${index}`}><Image src={work.image} alt={work.title} width={420} height={240} loading="lazy" unoptimized/><figcaption>{work.title}</figcaption></figure>)}</div></div>}
        </section>

        <section className="paid-process"><div><span className="paid-kicker">A CLEAR PROCESS</span><h2>How it works</h2></div><ol>{["Enquiry", "Discussion", "Quotation", "Advance payment", "Work in progress", "Final delivery"].map((step,index) => <li key={step}><span>{String(index+1).padStart(2,"0")}</span>{step}</li>)}</ol></section>
        <section className="paid-policies"><article><span className="paid-kicker">SCOPE & REVISIONS</span><h3>Clear rounds, agreed up front.</h3><p>Revision rounds and what counts as a revision are confirmed in the quote before work begins. New requests outside the agreed scope may change the price or delivery date.</p></article><article><span className="paid-kicker">DELIVERY & PAYMENT</span><h3>Timelines follow the brief.</h3><p>Delivery dates are agreed after reviewing the full brief and assets. Work starts after the agreed advance payment; remaining payment and final handover are confirmed in writing.</p></article></section>
        <details className="paid-faq"><summary>FAQ <span>＋</span></summary><div><h3>Are these final prices?</h3><p>No. They are starting prices. The final quote depends on footage or page count, complexity, integrations, revisions, and delivery requirements.</p><h3>Can I ask for something outside these folders?</h3><p>Yes. Choose a custom package and describe what you have in mind. I’ll review the scope and reply with next steps.</p><h3>Are hosting and domains included?</h3><p>They are not included in website package starting prices. Hosting, domains, third-party subscriptions, and additional integrations can be quoted separately.</p></div></details>
        <aside className="paid-contact-cta"><div><span className="paid-kicker">HAVE A DIFFERENT BRIEF?</span><h2>Let’s talk through it.</h2><p>Share the goal, constraints, and references. We can shape the right scope together.</p></div><button type="button" className="paid-primary" onClick={() => openBooking({ id: "custom-enquiry", category: "Website Development", title: "Custom project enquiry", price: "Let’s discuss", summary: "Custom project", includes: [] })}>START AN ENQUIRY ↗</button></aside>
        <footer className="subpage-footer"><Link href={href("/")}>← Back to the portfolio</Link><Link href={href("/contact")}>Contact ↗</Link></footer>
      </div>
    </div><StudioDock publishedClean={data.cleanMode}/>
    {booking && <div className="paid-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setBooking(null); }}><section className="paid-enquiry" role="dialog" aria-modal="true" aria-labelledby="paid-enquiry-title"><button type="button" className="paid-modal-close" aria-label="Close enquiry" onClick={() => setBooking(null)}>×</button><span className="paid-kicker">NEW PROJECT / {booking.category.toUpperCase()}</span><h2 id="paid-enquiry-title">{booking.title}</h2><p className="paid-modal-price">{booking.price} <span>starting price</span></p>{data.email ? <form onSubmit={submitEnquiry}><label>Your name<input name="name" required autoComplete="name"/></label><label>Email address<input name="email" type="email" required autoComplete="email"/></label><label>Project description<textarea name="description" required rows={4} placeholder="What are you looking to make?"/></label><div className="paid-form-row"><label>Budget<input name="budget" placeholder="Optional"/></label><label>Expected deadline<input name="deadline" placeholder="e.g. flexible / 15 May"/></label></div><label>Reference links<input name="references" type="url" placeholder="https://… (optional)"/></label><button className="paid-primary" type="submit">OPEN ENQUIRY EMAIL ↗</button>{sent && <p className="paid-sent-note" role="status">Your email app should open with the package and details filled in. Send the message there to complete the enquiry.</p>}</form> : <div className="paid-no-email"><p>Add a valid contact email in the portfolio profile to enable package enquiries.</p><Link href={href("/contact")}>Open contact page ↗</Link></div>}<p className="paid-privacy-note">This opens your email app with a prepared message. Nothing is submitted or stored by this site.</p></section></div>}
  </main>;
}
