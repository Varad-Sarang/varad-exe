import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { artworks, categoryLabel } from "../../data";
import { ArtCard } from "../../art-card";
import MediaViewer from "../../media-viewer";
import styles from "../../art.module.css";
import { artPath } from "../../art-path";
import { getPublishedArtworks } from "../../public-artworks";
import { ArtLoading } from "../../art-loading";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return artworks.map((work) => ({ slug: work.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const currentArtworks = await getPublishedArtworks();
  const work = currentArtworks.find((item) => item.slug === slug);
  return work ? { title: work.title, description: work.description } : { title: "Work not found" };
}

async function WorkDetailContent({ slug, username }: { slug: string; username?: string }) {
  const artworks = await getPublishedArtworks(username);
  const work = artworks.find((item) => item.slug === slug);
  if (!work) notFound();
  const related = artworks.filter((item) => item.slug !== slug).slice(0, 3);
  const root = artPath(username);
  return <>
    <section className={styles.detail} data-art-reveal>
      <Link href={`${root}/work`} className={styles.textLink}>← All works</Link>
      <div className={styles.pageHeading}><span className={styles.eyebrow}>{categoryLabel(work.category)}{work.year ? ` / ${work.year}` : ""}{work.placeholder ? " / Placeholder" : ""}</span><h1>{work.title}<span className={styles.period}>.</span></h1></div>
      <MediaViewer key={work.slug} work={work}/>
      <div className={styles.detailInfo}><div><span className={styles.eyebrow}>About this work</span><p>{work.description}</p></div><div><span className={styles.eyebrow}>Tools</span><p>{work.tools.length ? work.tools.join(" / ") : "Not specified"}</p></div></div>
      {work.driveUrl && <p className={styles.detailDrive}><a href={work.driveUrl} target="_blank" rel="noreferrer">Open Drive folder <span aria-hidden="true">↗</span></a></p>}
    </section>
    {related.length > 0 && <section className={styles.section} data-art-reveal><div className={styles.sectionHead}><div><span className={styles.eyebrow}>Continue browsing</span><h2>More works</h2></div></div><div className={styles.grid}>{related.map((item) => <ArtCard key={item.slug} work={item} username={username}/>)}</div></section>}
  </>;
}

export function ArtWorkDetailPage({ slug, username }: { slug: string; username?: string }) {
  return <Suspense fallback={<ArtLoading/>}><WorkDetailContent slug={slug} username={username}/></Suspense>;
}

export default async function WorkDetail({ params }: Props) {
  const { slug } = await params;
  return <ArtWorkDetailPage slug={slug}/>;
}
