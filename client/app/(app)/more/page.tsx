import type { Metadata } from "next";
import Link from "next/link";
import { AccountCard } from "@/components/auth/AccountCard";
import { NAV } from "@/components/layout/nav";
import { IconTile } from "@/components/ui/Controls";
import { IconChevronRight } from "@/components/ui/Icons";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "More" };

/** iPhone "More" tab: a Settings-style list of the sections that don't fit in the tab bar. */
export default function MorePage() {
  return (
    <>
      <PageHeader title="More" />
      <AccountCard variant="list" />
      <h3 className="section-title">All sections</h3>
      <ul className="card">
        {NAV.map(({ href, label, Icon, color }, i) => (
          <li key={href}>
            <Link href={href} className="flex items-center gap-3 pl-4 active:bg-fill">
              <IconTile color={color}>
                <Icon size={18} />
              </IconTile>
              <span className={`flex flex-1 items-center justify-between py-3 pr-3 ${i ? "hairline-t" : ""}`}>
                <span>{label}</span>
                <IconChevronRight size={16} className="text-label-3" strokeWidth={2.4} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
