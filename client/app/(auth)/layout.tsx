import type { ReactNode } from "react";

/** Signed-out screens: a single centred column, no sidebar or tab bar. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <main className="flex min-h-screen items-center justify-center px-4 py-10">{children}</main>;
}
