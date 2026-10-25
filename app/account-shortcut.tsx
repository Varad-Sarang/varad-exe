"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function AccountShortcut({ username }: { username?: string }) {
  const router = useRouter();
  const [account, setAccount] = useState<{ username: string } | null>(null);
  useEffect(() => {
    let active = true;
    void fetch("/api/account").then(response => response.ok ? response.json() : null).then(result => {
      if (active && result?.authenticated && result.username) setAccount({ username: result.username });
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  if (!account) return <Link className="account-shortcut" href="/account">SIGN IN <span>↗</span></Link>;
  const profile = `/${encodeURIComponent(account.username)}`;
  return <details className="account-shortcut-menu"><summary><span className="account-avatar">{account.username.slice(0, 1).toUpperCase()}</span><span className="account-shortcut-name">{account.username}</span><span className="account-shortcut-chevron">⌄</span></summary><div className="account-shortcut-panel"><div className="account-shortcut-heading">SIGNED IN AS <b>{account.username}</b></div><Link href="/admin">OPEN STUDIO ↗</Link><Link href={profile}>MY PORTFOLIO ↗</Link><button type="button" onClick={async () => { await fetch("/api/account", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) }); router.refresh(); window.location.assign(username ? `/${encodeURIComponent(username)}` : "/"); }}>SIGN OUT</button></div></details>;
}
