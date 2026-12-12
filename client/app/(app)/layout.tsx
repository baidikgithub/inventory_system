import type { ReactNode } from "react";
import { Suspense } from "react";
import { AccountCard } from "@/components/auth/AccountCard";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { NavLinks, NavLinksFallback, TabBar, TabBarFallback } from "@/components/layout/Sidebar";
import { IconBox } from "@/components/ui/Icons";

/**
 * Signed-in shell: iPadOS sidebar on wide screens, iPhone tab bar on phones.
 * Pages in (staff)/ are open to every role; pages in (manager)/ are wrapped in a manager guard.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <div className="flex min-h-screen">
        <aside className="glass sticky top-0 hidden h-screen w-56 shrink-0 flex-col px-2 pt-4 pb-3 shadow-[inset_-0.5px_0_0_var(--ios-separator)] md:flex">
          <div className="mb-3 flex items-center gap-2 px-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-gradient-to-b from-[#3d9bff] to-tint text-white shadow-sm">
              <IconBox size={20} />
            </span>
            <span className="text-[20px] font-bold tracking-tight">StockKeeper</span>
          </div>
          <Suspense fallback={<NavLinksFallback />}>
            <NavLinks />
          </Suspense>
          <div className="mt-auto">
            <AccountCard variant="sidebar" />
          </div>
        </aside>

        <main className="w-full min-w-0 flex-1 px-3 pt-3 pb-24 sm:px-5 md:pt-5 md:pb-6">{children}</main>
      </div>

      <Suspense fallback={<TabBarFallback />}>
        <TabBar />
      </Suspense>
    </AuthProvider>
  );
}
