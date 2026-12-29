import type { Metadata } from "next";
import Link from "next/link";
import styles from "./art.module.css";
import ArtNav from "./art-nav";
import ArtScrollEffects from "./scroll-effects";
import { artist } from "./data";
import "./art-fonts.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://varad-exe.onrender.com"),
  title: { default: "Varad — Art archive", template: "%s | Varad Art" },
  description: "An independent archive of digital art, image edits, motion and posters.",
  openGraph: { title: "Varad — Art archive", description: "Digital art, image edits, motion and posters.", type: "website" },
};

export function ArtShell({ children, username }: { children: React.ReactNode; username?: string }) {
  const contact = username ? `/${encodeURIComponent(username)}/contact` : artist.contactHref;
  const tech = username ? `/${encodeURIComponent(username)}` : "/";
  return <div className={styles.art} data-art-root>
    <ArtScrollEffects />
    <div className={styles.shell}>
      <ArtNav username={username} />
      <main>{children}</main>
      <footer className={styles.footer}>
        <div><span className={styles.eyebrow}>ART / END</span><p>{username || artist.name} · Creative work</p></div>
        <div className={styles.footerLinks}><Link href={contact}>Contact ↗</Link>{!username && artist.socials.map((social) => <a key={social.href} href={social.href} target="_blank" rel="noreferrer">{social.label} ↗</a>)}<Link href={tech}>Tech portfolio</Link></div>
      </footer>
    </div>
  </div>;
}

export default function ArtLayout({ children }: { children: React.ReactNode }) {
  return <ArtShell>{children}</ArtShell>;
}
