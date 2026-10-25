"use client";
import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function AccountPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"register" | "login">("register");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { void fetch("/api/account").then(response => response.json()).then(result => { if (result.authenticated) { localStorage.setItem("varad-active-username", result.username); router.replace("/admin"); } }); }, [router]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/account", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(mode === "register" ? { mode, username: form.get("username"), email: form.get("email"), password: form.get("password") } : { mode, identifier: form.get("identifier"), password: form.get("password") }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      localStorage.setItem("varad-active-username", result.username);
      router.replace("/admin");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Something went wrong."); }
    finally { setBusy(false); }
  }
  return <main className="account-shell"><div className="account-card"><Link className="account-back" href="/">← VARAD.EXE / PORTFOLIO</Link><p className="hand">YOUR PRIVATE WORKSPACE</p><h1>{mode === "register" ? "Create your account" : "Welcome back"}</h1><p className="account-intro">Save your portfolio and keep your studio ready whenever you return.</p><form onSubmit={submit}>{mode === "register" ? <><label>Username<input required name="username" type="text" minLength={3} maxLength={24} pattern="[A-Za-z0-9][A-Za-z0-9-]*[A-Za-z0-9]" autoComplete="username" placeholder="varad"/><small>Your public link will be /your-username</small></label><label>Email address<input required name="email" type="email" autoComplete="email" placeholder="you@example.com"/></label></> : <label>Username or email<input required name="identifier" type="text" autoComplete="username" placeholder="varad or you@example.com"/></label>}<label>Password<input required name="password" type="password" minLength={mode === "register" ? 12 : 1} autoComplete={mode === "register" ? "new-password" : "current-password"} placeholder={mode === "register" ? "At least 12 characters" : "Your password"}/></label>{error && <p className="account-error" role="alert">{error}</p>}<button className="account-submit" disabled={busy}>{busy ? "One moment…" : mode === "register" ? "Create account →" : "Sign in →"}</button></form><button className="account-toggle" onClick={() => { setMode(mode === "register" ? "login" : "register"); setError(""); }}>{mode === "register" ? "Already have an account? Sign in" : "New here? Create an account"}</button><p className="account-note">Each profile gets a public link such as /varad. Use the same link on any device.</p></div></main>;
}
