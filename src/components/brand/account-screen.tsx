"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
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

export function AccountScreen({ mode }: { mode: "login" | "signup" }) {
  const signup = mode === "signup";
  const dark = useSyncExternalStore(subscribeTheme, accountIsDark, () => false);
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
        <div className="account-fields">
          {signup && <label>Full name<input autoComplete="name" placeholder="Your name" /></label>}
          <label>Email address<input type="email" autoComplete="email" placeholder="you@example.com" /></label>
          <label>Password<input type="password" autoComplete={signup ? "new-password" : "current-password"} placeholder="Enter your password" /></label>
          {signup && <label>Confirm password<input type="password" autoComplete="new-password" placeholder="Enter your password again" /></label>}
          <button className="account-primary" type="button" disabled>{signup ? "Create account" : "Sign in"} <ArrowRight size={17} /></button>
          <div className="account-divider"><span>or</span></div>
          <button className="account-google" type="button" disabled>Continue with Google</button>
        </div>
        <p className="account-notice">Account access is not available yet.</p>
        <p className="account-switch">{signup ? "Already have an account?" : "New to KOKOMI?"} <Link href={signup ? "/login" : "/signup"}>{signup ? "Sign in" : "Create an account"}</Link></p>
      </section>
      </div>
    </main>
  );
}
