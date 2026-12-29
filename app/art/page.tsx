import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { categories } from "./data";
import { ArtCard } from "./art-card";
import OrbitGallery from "./orbit-gallery";
import styles from "./art.module.css";
import { artPath } from "./art-path";
import { getArtArchive } from "./public-artworks";

async function ArtHomeContent({ username }: { username?: string }) {
  const { artworks, artist } = await getArtArchive(username);
  const root = artPath(username);
  const featured = artworks.filter((work) => work.featured);
  const displayWorks = featured.length ? featured : artworks.slice(0, 3);
  const hero = featured[0] ?? artworks[0];
  return <>
    <section className={styles.hero} data-art-reveal>
      <div className={styles.heroMeta}><span>{artist.name} / Art archive</span><span>Index / 001</span></div>
      <div className={styles.heroTitle}><h1>Visual<br/>archive<span className={styles.period}>.</span></h1>
        <p>Selected art, image edits and motion studies.</p>
        <Link href={`${root}/work`} className={styles.lightButton}>Explore works <span>↗</span></Link>
      </div>
      {hero && <Link href={`${root}/work/${hero.slug}`} className={styles.heroArt} aria-label={`Open ${hero.title}`}>
        <Image src={hero.image} alt={hero.alt} width={600} height={800} sizes="(max-width: 600px) 52vw, 30vw" fetchPriority="high" />
      </Link>}
    </section>
    <OrbitGallery works={artworks} username={username} />
    <section className={styles.profileStrip} aria-label="Artist profile and media index" data-art-reveal>
      <div className={styles.profileIdentity}><div className={styles.avatar} aria-hidden="true">V<span>®</span></div><div><span className={styles.eyebrow}>Artist profile</span><h2>{artist.name}</h2><p>{artworks.length} archive entries · {categories.length} mediums</p></div></div>
      <div className={styles.highlights}>{categories.map((category) => {
        const cover = artworks.find((work) => work.category === category.id);
        return <Link key={category.id} href={`${root}/work?category=${category.id}`}>
          <span className={styles.highlightImage}>{cover ? <Image src={cover.image} alt="" width={96} height={128} sizes="64px"/> : category.label.slice(0, 1)}</span>
          <span>{category.label}</span>
        </Link>;
      })}</div>
    </section>
    <section className={styles.section} aria-labelledby="featured-heading" data-art-reveal>
      <div className={styles.sectionHead}><div><span className={styles.eyebrow}>Selected work</span><h2 id="featured-heading">{featured.length ? "Featured works" : "From the archive"}</h2></div><Link href="/art/work" className={styles.textLink}>View all ↗</Link></div>
      <div className={styles.grid}>{displayWorks.map((work) => <ArtCard key={work.slug} work={work} username={username}/>)}</div>
    </section>
    <section className={styles.section} aria-labelledby="gallery-heading" data-art-reveal>
      <div className={styles.sectionHead}><div><span className={styles.eyebrow}>Archive / Gallery</span><h2 id="gallery-heading">Visual index</h2></div><Link href={`${root}/work`} className={styles.textLink}>Browse gallery ↗</Link></div>
      <div className={styles.grid}>{artworks.map((work) => <ArtCard key={work.slug} work={work} username={username}/>)}</div>
    </section>
    <section className={styles.section} aria-labelledby="categories-heading" data-art-reveal>
      <div className={styles.sectionHead}><div><span className={styles.eyebrow}>02 / Index</span><h2 id="categories-heading">Browse by medium</h2></div></div>
      <div className={styles.categoryList}>{categories.map((category, index) => <Link key={category.id} href={`${root}/work?category=${category.id}`}><span>{String(index + 1).padStart(2, "0")}</span><strong>{category.label}</strong><span>↗</span></Link>)}</div>
    </section>
    <section className={styles.section} id="about" data-art-reveal>
      <div className={styles.sectionHead}><div><span className={styles.eyebrow}>03 / Profile</span><h2>About the artist</h2></div></div>
      <div className={styles.about}><p>{artist.bio}</p><div><span className={styles.eyebrow}>Tools</span><p>{artist.tools.length ? artist.tools.join(" / ") : "Add your tools in data.ts"}</p></div></div>
    </section>
    <section className={styles.section} id="contact" data-art-reveal>
      <div className={styles.sectionHead}><div><span className={styles.eyebrow}>04 / Connect</span><h2>Contact</h2></div><Link className={styles.lightButton} href={artist.contactHref}>Get in touch ↗</Link></div>
      <div className={styles.footerLinks}>{artist.socials.map((social) => <a key={social.href} href={social.href} target="_blank" rel="noreferrer">{social.label} ↗</a>)}</div>
    </section>
  </>;
}

export function ArtHomePage({ username }: { username?: string }) {
  return <Suspense fallback={<p className={styles.muted}>Opening the art archive…</p>}><ArtHomeContent username={username}/></Suspense>;
}

export default function ArtHome() {
  return <ArtHomePage/>;
}
