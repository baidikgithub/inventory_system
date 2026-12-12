"use client";

import Link from "next/link";
import { useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useSubmit } from "@/lib/hooks";
import { Alert } from "@/components/ui/Feedback";
import { IconBox, IconCheck, IconShield, IconWarning } from "@/components/ui/Icons";

type Mode = "signin" | "signup";

const COPY: Record<Mode, { title: string; subtitle: string; submit: string; busy: string; switchText: string; switchLink: string; switchHref: string }> = {
  signin: {
    title: "Welcome back",
    subtitle: "Sign in to manage your stock.",
    submit: "Sign In",
    busy: "Signing in…",
    switchText: "New to StockKeeper?",
    switchLink: "Create an account",
    switchHref: "/signup",
  },
  signup: {
    title: "Create your account",
    subtitle: "Join your team on StockKeeper.",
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

/** 1–4 bars with a label, for the sign-up meter. */
function strength(pw: string): { score: number; label: string; color: string } {
  if (pw.length < 8) return { score: 1, label: "Too short", color: "bg-ios-red" };
  const score =
    1 +
    Number(pw.length >= 12) +
    Number(/[a-z]/.test(pw) && /[A-Z]/.test(pw)) +
    Number(/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw));
  return [
    { score: 1, label: "Weak", color: "bg-ios-red" },
    { score: 2, label: "Fair", color: "bg-ios-orange" },
    { score: 3, label: "Good", color: "bg-ios-yellow" },
    { score: 4, label: "Strong", color: "bg-ios-green" },
  ][score - 1]!;
}

/** One row of an iOS grouped form: label on the left, borderless input on the right. */
function Row({ label, htmlFor, invalid, children }: { label: string; htmlFor: string; invalid?: boolean; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 pl-4 transition-colors focus-within:bg-tint/[0.04] [&+&]:hairline-t">
      <label htmlFor={htmlFor} className={`w-[5.5rem] shrink-0 py-3.5 text-[16px] font-medium ${invalid ? "text-ios-red" : ""}`}>
        {label}
      </label>
      <div className="flex min-w-0 flex-1 items-center pr-3">{children}</div>
    </div>
  );
}

const inputCls = "w-full min-w-0 bg-transparent py-3.5 text-[16px] text-label outline-none placeholder:text-label-3";

export function AuthForm({ mode }: { mode: Mode }) {
  const copy = COPY[mode];
  const signup = mode === "signup";
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [pendingFor, setPendingFor] = useState<string | null>(null); // email awaiting approval
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const meter = strength(form.password);

  const { submit, submitting, error, fieldErrors, setFieldErrors } = useSubmit(async () => {
    const email = form.email.trim();
    if (signup) {
      const res = await api.auth.signUp({ name: form.name.trim(), email, password: form.password });
      if (!res.signed_in) {
        setPendingFor(res.email);
        return;
      }
    } else {
      await api.auth.signIn({ email, password: form.password });
    }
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

  const onPasswordKey = (e: KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState("CapsLock"));
  const messages = (["name", "email", "password"] as const).map((k) => fieldErrors[k]).filter(Boolean);

  /* ---- after a staff sign-up: waiting for a manager ---- */
  if (pendingFor) {
    return (
      <div className="w-full max-w-[400px] text-center">
        <span className="mx-auto mb-5 flex h-16 w-16 animate-[auth-pop_500ms_ease-out] items-center justify-center rounded-full bg-ios-green text-white shadow-lg shadow-ios-green/30">
          <IconCheck size={32} strokeWidth={2.6} />
        </span>
        <h1 className="text-[26px] leading-tight font-bold">Request sent</h1>
        <p className="mx-auto mt-2 max-w-sm text-[15px] text-label-2">
          Your account <span className="font-medium text-label">{pendingFor}</span> was created. A manager needs to
          approve it on the Team page. You can sign in as soon as they do.
        </p>
        <Link href="/signin" className="btn btn-primary mt-6 w-full rounded-[12px] py-3 text-[17px]">
          Back to Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[400px]">
      <div className="mb-7">
        <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-[14px] bg-gradient-to-b from-[#3d9bff] to-tint text-white shadow-md shadow-tint/30 lg:hidden">
          <IconBox size={26} />
        </span>
        <h1 className="text-[30px] leading-[36px] font-bold tracking-tight">{copy.title}</h1>
        <p className="mt-1 text-[16px] text-label-2">{copy.subtitle}</p>
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-3">
        {error && !messages.length && <Alert>{error}</Alert>}

        <div className="card shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_rgba(0,0,0,0.05)]">
          {signup && (
            <Row label="Name" htmlFor="name" invalid={!!fieldErrors.name}>
              <input id="name" className={inputCls} placeholder="Your full name" autoComplete="name" value={form.name} onChange={set("name")} aria-invalid={!!fieldErrors.name} />
            </Row>
          )}
          <Row label="Email" htmlFor="email" invalid={!!fieldErrors.email}>
            <input id="email" type="email" inputMode="email" className={inputCls} placeholder="name@company.com" autoComplete={signup ? "email" : "username"} autoCapitalize="none" spellCheck={false} value={form.email} onChange={set("email")} aria-invalid={!!fieldErrors.email} />
          </Row>
          <Row label="Password" htmlFor="password" invalid={!!fieldErrors.password}>
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              className={inputCls}
              placeholder={signup ? "8+ characters" : "Your password"}
              autoComplete={signup ? "new-password" : "current-password"}
              value={form.password}
              onChange={set("password")}
              onKeyDown={onPasswordKey}
              onKeyUp={onPasswordKey}
              onBlur={() => setCapsLock(false)}
              aria-invalid={!!fieldErrors.password}
              aria-describedby={signup ? "pw-strength" : undefined}
            />
            <button type="button" className="ml-2 shrink-0 cursor-pointer rounded-md px-1 text-[15px] font-medium text-tint hover:opacity-70" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Hide password" : "Show password"}>
              {showPassword ? "Hide" : "Show"}
            </button>
          </Row>
        </div>

        {capsLock && (
          <p className="flex items-center gap-1.5 px-4 text-[13px] font-medium text-ios-orange" role="status">
            <IconWarning size={15} /> Caps Lock is on
          </p>
        )}

        {signup && form.password && (
          <div id="pw-strength" className="px-4" aria-live="polite">
            <div className="flex gap-1">
              {[1, 2, 3, 4].map((i) => (
                <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i <= meter.score ? meter.color : "bg-fill-2"}`} />
              ))}
            </div>
            <p className="mt-1 text-[12px] text-label-2">
              Password strength: <span className="font-medium text-label">{meter.label}</span>
            </p>
          </div>
        )}

        {messages.length > 0 ? (
          <ul className="space-y-0.5 px-4 text-[13px] text-ios-red" role="alert">
            {messages.map((m) => <li key={m}>{m}</li>)}
          </ul>
        ) : (
          signup && !form.password && <p className="px-4 text-[13px] text-label-2">Use at least 8 characters, with a letter and a number.</p>
        )}

        <button
          type="submit"
          className="btn btn-primary w-full rounded-[12px] py-3 text-[17px] shadow-md shadow-tint/25 transition-transform hover:brightness-105 active:scale-[0.99]"
          disabled={submitting}
        >
          {submitting ? copy.busy : copy.submit}
        </button>

        {signup && (
          <p className="flex items-start gap-2 rounded-[12px] bg-tint/[0.07] px-3 py-2.5 text-[13px] text-label-2">
            <IconShield size={16} className="mt-px shrink-0 text-tint" />
            <span>The first account becomes the <b className="text-label">manager</b>. Everyone else joins as <b className="text-label">staff</b> once a manager approves them.</span>
          </p>
        )}
      </form>

      <p className="mt-7 text-center text-[15px] text-label-2">
        {copy.switchText}{" "}
        <Link href={copy.switchHref} className="font-semibold text-tint hover:underline">
          {copy.switchLink}
        </Link>
      </p>
    </div>
  );
}
