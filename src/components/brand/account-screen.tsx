import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { KokomiWordmark } from "./kokomi-logo";
import "./account-screen.css";

export function AccountScreen({ mode }: { mode: "login" | "signup" }) {
  const signup = mode === "signup";
  return (
    <main className="account-page">
      <header className="account-header">
        <Link href="/" aria-label="KOKOMI home"><KokomiWordmark size="lg" /></Link>
        <Link className="account-back" href="/"><ArrowLeft size={16} /> Back to home</Link>
      </header>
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
    </main>
  );
}
