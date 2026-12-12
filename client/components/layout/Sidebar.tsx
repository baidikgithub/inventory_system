"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { IconEllipsis } from "@/components/ui/Icons";
import { canOpen } from "@/lib/roles";
import { NAV, TAB_ROUTES } from "./nav";

const matches = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

/* ---------------- Sidebar (iPad / desktop) ---------------- */

export function NavLinks() {
  const pathname = usePathname();
  return <NavList isActive={(href) => matches(pathname, href)} />;
}

export function NavLinksFallback() {
  return <NavList isActive={() => false} />;
}

function NavList({ isActive }: { isActive: (href: string) => boolean }) {
  const { user } = useAuth();
  return (
    <nav className="flex flex-col gap-0.5">
      {NAV.filter((n) => canOpen(user, n.href)).map(({ href, label, Icon, color }) => {
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-2 rounded-[10px] px-2.5 py-[7px] text-[15px] transition-colors ${
              active ? "bg-tint text-white" : "text-label hover:bg-fill"
            }`}
          >
            <span
              className={`flex h-[26px] w-[26px] items-center justify-center rounded-[7px] text-white ${
                active ? "bg-white/20" : color
              }`}
            >
              <Icon size={16} />
            </span>
            <span className={active ? "font-semibold" : ""}>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/* ---------------- Tab bar (phone) ---------------- */

export function TabBar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const tabs = TAB_ROUTES[user?.role ?? "STAFF"];
  // "More" is highlighted on /more and on every page that is not a tab of its own.
  const onMore = pathname === "/more" || !tabs.some((t) => matches(pathname, t));
  return <TabList isActive={(href) => (href === "/more" ? onMore : matches(pathname, href))} />;
}

export function TabBarFallback() {
  return <TabList isActive={() => false} />;
}

function TabList({ isActive }: { isActive: (href: string) => boolean }) {
  const { user } = useAuth();
  const routes = TAB_ROUTES[user?.role ?? "STAFF"];
  const tabs = [
    ...NAV.filter((n) => routes.includes(n.href)),
    { href: "/more", label: "More", short: "More", Icon: IconEllipsis, color: "" },
  ];
  return (
    <nav className="glass hairline-t fixed inset-x-0 bottom-0 z-40 flex pb-[env(safe-area-inset-bottom)] md:hidden">
      {tabs.map(({ href, short, Icon }) => {
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            className={`flex flex-1 flex-col items-center gap-0.5 pt-1.5 pb-1 text-[10px] font-medium ${
              active ? "text-tint" : "text-ios-gray"
            }`}
          >
            <Icon size={24} />
            {short}
          </Link>
        );
      })}
    </nav>
  );
}
