export default function ThemePageAccent({ theme }: { theme: "terminal" | "blueprint" | "signal" | "community" | "future" }) {
  if (theme === "terminal") return <div className="theme-page-accent page-terminal-accent"><span>SESSION / PUBLIC PROFILE</span><i/><span>NODE 01 · HEALTHY</span><code>~/varad.exe</code></div>;
  if (theme === "blueprint") return <div className="theme-page-accent page-blueprint-accent"><span>RULER</span>{Array.from({ length: 9 }, (_, index) => <i key={index}><b>{String(index * 10).padStart(2, "0")}</b></i>)}<span>MM / 001</span></div>;
  if (theme === "signal") return <div className="theme-page-accent page-signal-accent"><span>FREQUENCY / 08.04</span><svg viewBox="0 0 500 28" preserveAspectRatio="none" aria-hidden="true"><path d="M0 14h65l13-10 16 20 14-16 12 6h54l12-7 13 14 12-9h65l12 6 14-12 14 22 13-16h62l15 7 12-5h63"/></svg><span>LIVE</span></div>;
  if (theme === "community") return <div className="theme-page-accent page-community-accent"><span>◈ OPEN SOURCE / OPEN MINDS</span><div><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div><span>COMMUNITY ONLINE</span></div>;
  return <div className="theme-page-accent page-future-accent"><span>AI × HUMANITY</span><div><i/><i/><i/></div><span>FUTURE SYSTEMS / ACTIVE</span></div>;
}
