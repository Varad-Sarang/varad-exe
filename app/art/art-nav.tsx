"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./art.module.css";

export default function ArtNav() {
  const path = usePathname();
  return <header className={styles.header}>
    <Link href="/art" className={styles.mark} aria-label="Art archive home">V<span>®</span></Link>
    <nav className={styles.nav} aria-label="Art navigation">
      <Link href="/art" aria-current={path === "/art" ? "page" : undefined}>Home</Link>
      <Link href="/art/work" aria-current={path.startsWith("/art/work") ? "page" : undefined}>Works</Link>
      <Link href="/art#about">About</Link>
      <Link href="/art#contact">Contact</Link>
    </nav>
    <Link href="/" className={styles.switch}>Tech</Link>
  </header>;
}
