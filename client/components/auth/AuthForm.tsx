"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useSubmit } from "@/lib/hooks";
import { Alert } from "@/components/ui/Feedback";
import { IconBox } from "@/components/ui/Icons";

type Mode = "signin" | "signup";

const COPY: Record<Mode, { title: string; subtitle: string; submit: string; busy: string; switchText: string; switchLink: string; switchHref: string }> = {
  signin: {
    title: "Sign In",
    subtitle: "Welcome back to StockKeeper.",
    submit: "Sign In",
    busy: "Signing in…",
    switchText: "Don't have an account?",
    switchLink: "Create one",
    switchHref: "/signup",
  },
  signup: {
    title: "Create Account",
    subtitle: "Start managing your inventory in a minute.",
    submit: "Create Account",
    busy: "Creating account…",
    switchText: "Already have an account?",
    switchLink: "Sign in",
    switchHref: "/signin",
  },
};

/** Where to go after signing in: the page the user was sent away from, if it is a local path. */
function nextPath(): string {
  const next = new URLSearchParams(window.location.search).get("next");
  // Only same-site paths: "//evil.com" or "/\evil.com" would be an open redirect.
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
}

/** One row of an iOS grouped form: label on the left, borderless input on the right. */
function Row({ label, htmlFor, invalid, children }: { label: string; htmlFor: string; invalid?: boolean; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 pl-4 [&+&]:hairline-t">
      <label htmlFor={htmlFor} className={`w-[5.5rem] shrink-0 py-3 text-[17px] ${invalid ? "text-ios-red" : ""}`}>
        {label}
      </label>
      <div className="flex min-w-0 flex-1 items-center pr-3">{children}</div>
    </div>
  );
}

const inputCls = "w-full min-w-0 bg-transparent py-3 text-[17px] text-label outline-none placeholder:text-label-3";

export function AuthForm({ mode }: { mode: Mode }) {
  const copy = COPY[mode];
  const signup = mode === "signup";
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const { submit, submitting, error, fieldErrors, setFieldErrors } = useSubmit(async () => {
    const email = form.email.trim();
    if (signup) await api.auth.signUp({ name: form.name.trim(), email, password: form.password });
    else await api.auth.signIn({ email, password: form.password });
    // Full page load: starts the signed-in app with fresh data and no state from before.
    window.location.assign(nextPath());
    await new Promise(() => {}); // keep the button in its busy state while the page changes
  });

  function validate() {
    const errs: Record<string, string> = {};
    if (signup && !form.name.trim()) errs.name = "Enter your name";
    if (!form.email.trim()) errs.email = "Enter your email";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = "Enter a valid email address";
    if (!form.password) errs.password = "Enter your password";
    else if (signup) {
      if (form.password.length < 8) errs.password = "Use at least 8 characters";
      else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) errs.password = "Include at least one letter and one number";
      else if (form.password.trim() !== form.password) errs.password = "Password cannot start or end with a space";
    }
    return errs;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) return setFieldErrors(errs);
    await submit();
  }

  const messages = (["name", "email", "password"] as const).map((k) => fieldErrors[k]).filter(Boolean);

  return (
    <div className="w-full max-w-sm">
      <div className="mb-6 flex flex-col items-center text-center">
        <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-[18px] bg-gradient-to-b from-[#3d9bff] to-tint text-white shadow-md">
          <IconBox size={34} />
        </span>
        <h1 className="text-[28px] leading-[34px] font-bold">{copy.title}</h1>
        <p className="mt-1 text-[15px] text-label-2">{copy.subtitle}</p>
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-3">
        {error && !messages.length && <Alert>{error}</Alert>}

        <div className="card">
          {signup && (
            <Row label="Name" htmlFor="name" invalid={!!fieldErrors.name}>
              <input id="name" className={inputCls} placeholder="Your name" autoComplete="name" value={form.name} onChange={set("name")} aria-invalid={!!fieldErrors.name} />
            </Row>
          )}
          <Row label="Email" htmlFor="email" invalid={!!fieldErrors.email}>
            <input id="email" type="email" inputMode="email" className={inputCls} placeholder="name@example.com" autoComplete={signup ? "email" : "username"} autoCapitalize="none" spellCheck={false} value={form.email} onChange={set("email")} aria-invalid={!!fieldErrors.email} />
          </Row>
          <Row label="Password" htmlFor="password" invalid={!!fieldErrors.password}>
            <input id="password" type={showPassword ? "text" : "password"} className={inputCls} placeholder={signup ? "8+ characters" : "Required"} autoComplete={signup ? "new-password" : "current-password"} value={form.password} onChange={set("password")} aria-invalid={!!fieldErrors.password} />
            <button type="button" className="ml-2 shrink-0 cursor-pointer text-[15px] text-tint" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Hide password" : "Show password"}>
              {showPassword ? "Hide" : "Show"}
            </button>
          </Row>
        </div>

        {messages.length > 0 ? (
          <ul className="space-y-0.5 px-4 text-[13px] text-ios-red" role="alert">
            {messages.map((m) => <li key={m}>{m}</li>)}
          </ul>
        ) : (
          signup && <p className="px-4 text-[13px] text-label-2">Use at least 8 characters, with a letter and a number.</p>
        )}

        <button type="submit" className="btn btn-primary w-full rounded-[12px] py-3 text-[17px]" disabled={submitting}>
          {submitting ? copy.busy : copy.submit}
        </button>
      </form>

      <p className="mt-6 text-center text-[15px] text-label-2">
        {copy.switchText}{" "}
        <Link href={copy.switchHref} className="font-medium text-tint">
          {copy.switchLink}
        </Link>
      </p>
    </div>
  );
}
