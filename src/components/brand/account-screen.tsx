"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { KokomiWordmark } from "./kokomi-logo";
import "./account-screen.css";

function subscribeTheme(listener: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener("storage", listener);
  media.addEventListener("change", listener);
  return () => {
    window.removeEventListener("storage", listener);
    media.removeEventListener("change", listener);
  };
}

function accountIsDark() {
  try {
    const saved = JSON.parse(window.localStorage.getItem("kokomi.workspace.v2") || "{}");
    const theme = saved.settings?.theme;
    return theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  } catch {
    return false;
  }
}

function SakuraArtwork() {
  return (
    <aside className="account-art" aria-hidden="true">
      <svg viewBox="0 0 440 320" fill="none" className="account-art-svg">
        <defs>
          <g id="account-blossom" fill="#efa1bb">
            {[0, 72, 144, 216, 288].map((angle) => <path key={angle} transform={`rotate(${angle})`} d="M0 -2 C-10 -8 -10 -21 -4 -25 L0 -21 L4 -25 C10 -21 10 -8 0 -2Z" />)}
            <circle r="3" fill="#f8d2df" />
          </g>
        </defs>
        <circle cx="320" cy="100" r="65" fill="#b66785" opacity=".22" />
        <g stroke="#74505e" strokeLinecap="round">
          <path d="M-20 300 Q95 240 179 150 T345 42" strokeWidth="10" />
          <path d="M88 235 Q102 160 66 100 M150 180 Q219 178 265 133 M201 128 Q206 77 183 35 M260 89 Q323 97 380 64" strokeWidth="4" />
        </g>
        {[[66,100,.8],[84,135,.5],[103,174,.7],[183,35,.7],[205,76,.8],[179,150,1],[265,133,.75],[232,161,.5],[345,42,.8],[380,64,.65],[300,83,.5]].map(([x,y,s]) => <use key={`${x}-${y}`} href="#account-blossom" transform={`translate(${x} ${y}) scale(${s})`} />)}
        <g fill="#e995b3" opacity=".7"><ellipse cx="38" cy="55" rx="5" ry="2" transform="rotate(-35 38 55)" /><ellipse cx="295" cy="205" rx="6" ry="2" transform="rotate(-25 295 205)" /><ellipse cx="365" cy="162" rx="4" ry="2" transform="rotate(35 365 162)" /></g>
      </svg>
      <div className="account-art-copy"><strong>kokomi<span>.</span></strong><p>Your career workspace</p></div>
    </aside>
  );
}

export function AccountScreen({ mode, googleEnabled }: { mode: "login" | "signup"; googleEnabled: boolean }) {
  const signup = mode === "signup";
  const router = useRouter();
  const searchParams = useSearchParams();
  const dark = useSyncExternalStore(subscribeTheme, accountIsDark, () => false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const callback = searchParams.get("callbackUrl");
  const destination = callback?.startsWith("/") && !callback.startsWith("//") ? callback : "/assistant";

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setError("");
    setNotice("");
    if (signup && password !== confirmPassword) { setError("Those passwords don’t match."); return; }
    setBusy(true);
    try {
      if (signup) {
        const response = await fetch("/api/auth/register", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password }),
        });
        const body = await response.json();
        if (!response.ok) { setError(body.error || "Unable to create your account."); return; }
      }
      const result = await signIn("credentials", { email, password, redirect: false, redirectTo: destination });
      if (result?.error || !result?.ok) { setError(signup ? "Your account was created, but sign-in failed. Please sign in." : "Email or password is incorrect."); return; }
      router.replace(destination);
      router.refresh();
    } catch {
      setError("KOKOMI couldn’t connect. Please try again.");
    } finally { setBusy(false); }
  };

  const googleSignIn = async () => {
    setBusy(true); setError("");
    try { await signIn("google", { redirectTo: destination }); }
    catch { setError("Google sign-in couldn’t start. Please try again."); setBusy(false); }
  };

  return (
    <main className="account-page" data-theme={dark ? "dark" : "light"}>
      <header className="account-header">
        <Link href="/" aria-label="KOKOMI home"><KokomiWordmark size="lg" /></Link>
        <Link className="account-back" href="/"><ArrowLeft size={16} /> Back to home</Link>
      </header>
      <div className="account-content">
      <SakuraArtwork />
      <section className="account-card" aria-labelledby="account-title">
        <div className="account-eyebrow">KOKOMI workspace</div>
        <h1 id="account-title">{signup ? "Create your account" : "Welcome back"}</h1>
        <p className="account-intro">{signup ? "Start your career workspace." : "Sign in to your career workspace."}</p>
        <form className="account-fields" onSubmit={submit}>
          {signup && <label>Full name<input required minLength={2} maxLength={100} autoComplete="name" placeholder="Your name" value={name} onChange={(event) => setName(event.target.value)} /></label>}
          <label>Email address<input required type="email" maxLength={254} autoComplete="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>Password<input required type="password" minLength={signup ? 12 : 1} maxLength={128} autoComplete={signup ? "new-password" : "current-password"} placeholder={signup ? "At least 12 characters" : "Enter your password"} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          {!signup && <button type="button" className="account-forgot" onClick={() => setNotice("Password reset isn’t configured because KOKOMI has no email delivery service yet.")}>Forgot password?</button>}
          {signup && <label>Confirm password<input required type="password" minLength={12} maxLength={128} autoComplete="new-password" placeholder="Enter your password again" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label>}
          {error && <p className="account-error" role="alert">{error}</p>}
          {notice && <p className="account-notice" role="status">{notice}</p>}
          <button className="account-primary" type="submit" disabled={busy}>{busy ? "Please wait…" : signup ? "Create account" : "Sign in"} <ArrowRight size={17} /></button>
          <div className="account-divider"><span>or</span></div>
          <button className="account-google" type="button" disabled={busy || !googleEnabled} onClick={googleSignIn}>{googleEnabled ? "Continue with Google" : "Google sign-in needs setup"}</button>
          {!googleEnabled && <p className="account-notice">Google sign-in will be available after Google OAuth credentials are added to the server environment.</p>}
        </form>
        <p className="account-switch">{signup ? "Already have an account?" : "New to KOKOMI?"} <Link href={signup ? "/login" : "/signup"}>{signup ? "Sign in" : "Create an account"}</Link></p>
      </section>
      </div>
    </main>
  );
}
