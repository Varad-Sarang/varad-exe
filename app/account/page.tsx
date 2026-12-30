"use client";

import { type FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "./account.css";

export default function AccountPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"register" | "login">("login");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  function enterStudio(username: string) {
    try { localStorage.setItem("varad-active-username", username); } catch { /* Storage is optional. */ }
    router.replace("/admin");
  }

  useEffect(() => {
    let active = true;
    void fetch("/api/account").then(response => response.json()).then(result => {
      if (active && result.authenticated) {
        try { localStorage.setItem("varad-active-username", result.username); } catch { /* Storage is optional. */ }
        router.replace("/admin");
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(""); setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/account", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "register"
          ? { mode, username: form.get("username"), email: form.get("email"), password: form.get("password") }
          : { mode, identifier: form.get("identifier"), password: form.get("password") }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not sign in.");
      enterStudio(result.username);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Something went wrong."); }
    finally { setBusy(false); }
  }

  function switchMode(next: "register" | "login") {
    setMode(next); setError(""); setShowPassword(false);
  }

  return <main className="account-page">
    <Link className="account-page-back" href="/">← Back to portfolio</Link>
    <div className="account-layout">
      <section className="account-identity" aria-label="Portfolio Studio">
        <span className="account-brand">V<span> / </span> STUDIO</span>
        <div><p className="account-overline">PRIVATE WORKSPACE</p><h1>Your portfolio studio.</h1><p>Manage your projects, artwork and public portfolio from one workspace.</p></div>
        <div className="account-identity-grid" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
      </section>
      <section className="account-form-panel">
        <div className="account-tabs" role="group" aria-label="Account action">
          <button type="button" aria-pressed={mode === "login"} onClick={() => switchMode("login")}>Sign in</button>
          <button type="button" aria-pressed={mode === "register"} onClick={() => switchMode("register")}>Create account</button>
        </div>
        <h2>{mode === "register" ? "Create your account" : "Welcome back"}</h2>
        <p className="account-form-intro">{mode === "register" ? "Choose a username for your public portfolio." : "Sign in to continue to your workspace."}</p>
        <form key={mode} onSubmit={submit}>
          {mode === "register" ? <>
            <label>Username<input required name="username" minLength={3} maxLength={24} pattern="[A-Za-z0-9][A-Za-z0-9-]*[A-Za-z0-9]" autoComplete="username" placeholder="Your username"/><small>Your public link will be /your-username.</small></label>
            <label>Email address<input required name="email" type="email" autoComplete="email" placeholder="you@example.com"/></label>
          </> : <label>Username or email<input required name="identifier" autoComplete="username" placeholder="Username or email address"/></label>}
          <label>Password<span className="account-password"><input required name="password" type={showPassword ? "text" : "password"} minLength={mode === "register" ? 12 : 1} autoComplete={mode === "register" ? "new-password" : "current-password"} placeholder={mode === "register" ? "At least 12 characters" : "Enter your password"}/><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</button></span></label>
          {error && <p className="account-form-error" role="alert">{error}</p>}
          <button className="account-form-submit" disabled={busy}>{busy ? "Please wait…" : mode === "register" ? "Create account" : "Sign in"} <span aria-hidden="true">→</span></button>
        </form>
        <p className="account-form-foot">Your portfolio stays private until you publish it.</p>
      </section>
    </div>
  </main>;
}
