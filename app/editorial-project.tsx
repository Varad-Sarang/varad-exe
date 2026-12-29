import Link from "next/link";
import Image from "next/image";
import { portfolioHref } from "@/app/portfolio-cache";
import styles from "./editorial-project.module.css";
import PrecisionCursor from "@/app/precision-cursor";

type Project = {
  title: string;
  description: string;
  image?: string;
  featured?: boolean;
  technologies?: string[];
  role?: string;
  year?: string;
  githubUrl?: string;
  liveUrl?: string;
  problem?: string;
  solution?: string;
  outcome?: string;
};

export default function EditorialProject({ project, username }: { project: Project; username?: string }) {
  const sections = [
    { label: "Challenge", text: project.problem },
    { label: "Build", text: project.solution },
    { label: "Outcome", text: project.outcome },
  ].filter((section): section is { label: string; text: string } => Boolean(section.text?.trim()));
  const facts = [
    { label: "Role", value: project.role },
    { label: "Year", value: project.year },
    { label: "Stack", value: project.technologies?.join(" / ") },
  ].filter((fact) => Boolean(fact.value));
  const safeLink = (url?: string) => url && /^https?:\/\//i.test(url) ? url : undefined;
  const github = safeLink(project.githubUrl);
  const live = safeLink(project.liveUrl);

  return <article className={styles.caseFile}>
    <PrecisionCursor/>
    <div className={styles.topline}>
      <Link href={portfolioHref("/projects", username)}>← Project index</Link>
      <span>Case study / {project.year || "Archive"}</span>
    </div>
    <section className={styles.cover}>
      <div className={styles.coverTitle}>
        <span className={styles.kicker}>Selected project {project.featured ? "/ Featured" : ""}</span>
        <h1>{project.title}</h1>
        <p>{project.description}</p>
      </div>
      <div className={styles.coverVisual}>
        {project.image
          ? <Image src={project.image} alt={`${project.title} project preview`} fill sizes="(max-width: 760px) 90vw, 50vw" unoptimized className={styles.screenshot} priority/>
          : <div className={styles.noImage}><span>Project file</span><strong>{project.title}</strong><span>Preview not added</span></div>}
      </div>
      <div className={styles.coverNumber} aria-hidden="true">01.</div>
    </section>
    <div className={styles.facts}>
      {facts.map((fact) => <div key={fact.label}><span className={styles.kicker}>{fact.label}</span><p>{fact.value}</p></div>)}
      {(github || live) && <div><span className={styles.kicker}>Links</span><div className={styles.links}>
        {github && <a href={github} target="_blank" rel="noreferrer">Source code ↗</a>}
        {live && <a href={live} target="_blank" rel="noreferrer">Live project ↗</a>}
      </div></div>}
    </div>
    <section className={styles.chapter}>
      <div className={styles.chapterHeading}><span className={styles.kicker}>01 / Overview</span><h2>Project<br/>notes<span>.</span></h2></div>
      <p>{project.description}</p>
    </section>
    {sections.map((section, index) => <section className={styles.chapter} key={section.label}>
      <div className={styles.chapterHeading}><span className={styles.kicker}>{String(index + 2).padStart(2, "0")} / Case study</span><h2>{section.label}<span>.</span></h2></div>
      <p>{section.text}</p>
    </section>)}
    <footer className={styles.bottom}>
      <Link href={portfolioHref("/projects", username)}>← All projects</Link>
      <Link href={portfolioHref("/contact", username)}>Get in touch ↗</Link>
    </footer>
  </article>;
}
