"use client";

import Link from "next/link";
import { useAuth } from "@/components/auth/AuthProvider";
import { IconTile } from "@/components/ui/Controls";
import { IconChevronRight } from "@/components/ui/Icons";
import { canOpen } from "@/lib/roles";
import { NAV } from "./nav";

/** Settings-style list of every section the signed-in user may open. */
export function MoreList() {
  const { user } = useAuth();
  return (
    <>
      <h3 className="section-title">All sections</h3>
      <ul className="card">
        {NAV.filter((n) => canOpen(user, n.href)).map(({ href, label, Icon, color }, i) => (
          <li key={href}>
            <Link href={href} className="flex items-center gap-3 pl-3 active:bg-fill">
              <IconTile color={color}>
                <Icon size={18} />
              </IconTile>
              <span className={`flex flex-1 items-center justify-between py-2 pr-3 ${i ? "hairline-t" : ""}`}>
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
