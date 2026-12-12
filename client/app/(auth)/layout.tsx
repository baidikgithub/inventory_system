import type { ReactNode } from "react";
import { AuthHero } from "@/components/auth/AuthHero";

/** Signed-out screens: branded hero on the left (banner on phones), form on the right. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-bg lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <AuthHero />
      <div className="flex min-h-screen flex-col">
        <AuthHero compact />
        <main className="flex flex-1 items-center justify-center px-5 py-8 sm:px-10">{children}</main>
      </div>
    </div>
  );
}
