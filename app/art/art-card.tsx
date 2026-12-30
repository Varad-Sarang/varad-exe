import Link from "next/link";
import Image from "next/image";
import { type Artwork, categoryLabel } from "./data";
import styles from "./art.module.css";
import { artPath } from "./art-path";
import { artworkPreview } from "./art-preview";

export function ArtCard({
  work,
  layout = "grid",
  username,
}: {
  work: Artwork;
  layout?: "grid" | "project";
  username?: string;
}) {
  const href = artPath(username, `/work/${work.slug}`);
  if (layout === "project") {
    return <Link href={href} className={styles.projectCard}>
      <div className={styles.projectMeta}>
        <span>{categoryLabel(work.category)}</span>
        {work.videoSrc && <span className={styles.projectTools}>Video preview</span>}
        {work.tools.length > 0 && (
          <span className={styles.projectTools}>{work.tools.slice(0, 3).join(" / ")}</span>
        )}
      </div>
      <div className={styles.projectImage}>
        <Image
          src={artworkPreview(work.image)}
          alt={work.alt}
          fill
          sizes="(max-width: 760px) 100vw, 55vw"
          unoptimized
          unoptimized
        />
      </div>
      <div className={styles.projectPlaceholder}>
        <span>{work.placeholder ? "Placeholder · replace with your artwork" : categoryLabel(work.category)}</span>
        {work.year && <span>{work.year}</span>}
      </div>
      <div className={styles.projectInfo}>
        <div className={styles.projectCopy}>
          <h2>{work.title}</h2>
          <p>{work.description}</p>
        </div>
        <dl className={styles.projectFacts}>
          {work.role && <div><dt>Role</dt><dd>{work.role}</dd></div>}
          {work.tools.length > 0 && <div><dt>Software</dt><dd>{work.tools.join(" / ")}</dd></div>}
        </dl>
      </div>
    </Link>;
  }

  return <Link href={href} className={styles.card} data-art-reveal>
    <div className={styles.cardImage}>
      <Image
        src={artworkPreview(work.image)}
        alt={work.alt}
        width={600}
        height={800}
        sizes="(max-width: 600px) 48vw, (max-width: 900px) 33vw, (max-width: 1200px) 25vw, 20vw"
        unoptimized
        unoptimized
      />
      {work.placeholder && <span className={styles.gridPlaceholder}>Placeholder</span>}
    </div>
    <div className={styles.cardCaption}>
      <strong>{work.title}</strong>
      <span>{categoryLabel(work.category)}{work.year ? ` / ${work.year}` : ""}</span>
    </div>
  </Link>;
}
