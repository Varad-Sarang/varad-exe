"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./art.module.css";

export default function ArtNav({ username }: { username?: string }) {
  const root = username ? `/${encodeURIComponent(username)}/art` : "/art";
  const tech = username ? `/${encodeURIComponent(username)}` : "/";
  const path = usePathname();
  return <header className={styles.header}>
    <Link href={root} className={styles.mark} aria-label="Art archive home">V<span>®</span></Link>
    <nav className={styles.nav} aria-label="Art navigation">
      <Link href={root} aria-current={path === root ? "page" : undefined}>Home</Link>
      <Link href={`${root}/work`} aria-current={path.startsWith(`${root}/work`) ? "page" : undefined}>Works</Link>
      <Link href={`${root}#about`}>About</Link>
      <Link href={`${root}#contact`}>Contact</Link>
    </nav>
    <Link href={tech} className={styles.switch}>Tech</Link>
  </header>;
}
