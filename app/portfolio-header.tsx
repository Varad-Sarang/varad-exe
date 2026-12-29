import Link from "next/link";
import AccountShortcut from "@/app/account-shortcut";
import { portfolioHref } from "@/app/portfolio-cache";

type PageKey = "home" | "about" | "projects" | "playground" | "paid-works" | "contact";
const navigation: { key: PageKey; label: string; path: string }[] = [
  { key: "home", label: "HOME", path: "/" },
  { key: "about", label: "ABOUT", path: "/about" },
  { key: "projects", label: "PROJECTS", path: "/projects" },
  { key: "playground", label: "LAB", path: "/playground" },
  { key: "paid-works", label: "PAID WORKS", path: "/paid-works" },
];

export default function PortfolioHeader({ username, current, linkedin, instagram, email }: { username?: string; current: PageKey; linkedin?: string; instagram?: string; email?: string }) {
  return <header className="topbar" data-tour="header">
    <Link className="brand-mark" data-tour="brand" href={portfolioHref("/", username)} aria-label="Home">V<span>&gt;</span></Link>
    <nav className="main-nav" data-tour="nav" aria-label="Main navigation">{navigation.map((item, index) => <Link key={item.key} className={current === item.key ? "nav-current" : ""} href={portfolioHref(item.path, username)} aria-current={current === item.key ? "page" : undefined}><span>{String(index + 1).padStart(2, "0")}</span> {item.label}</Link>)}<Link href={username ? `/${encodeURIComponent(username)}/art` : "/art"}><span>06</span> ART</Link></nav>
    <div className="social-dots">{linkedin && <a aria-label="LinkedIn" href={linkedin.startsWith("http") ? linkedin : `https://${linkedin}`} target="_blank" rel="noreferrer">in</a>}{instagram && <a aria-label="Instagram" href={instagram.startsWith("http") ? instagram : `https://${instagram}`} target="_blank" rel="noreferrer">◎</a>}{email && <a aria-label="Email" href={`mailto:${email}`}>✉</a>}</div>
    <AccountShortcut username={username}/>
    <Link className={`contact-nav${current === "contact" ? " contact-current" : ""}`} data-tour="contact" href={portfolioHref("/contact", username)}>CONTACT ↗</Link>
  </header>;
}
