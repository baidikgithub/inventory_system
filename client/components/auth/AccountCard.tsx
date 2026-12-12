"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/roles";
import type { UserRole } from "@/lib/types";
import { useAuth } from "./AuthProvider";

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
}

export function RoleBadge({ role }: { role: UserRole }) {
  const tone = role === "MANAGER" ? "bg-ios-purple/14 text-ios-purple" : "bg-ios-teal/14 text-ios-teal";
  return <span className={`inline-flex rounded-full px-1.5 py-px text-[11px] font-semibold ${tone}`}>{ROLE_LABEL[role]}</span>;
}

/** Signed-in user with a Sign Out action: compact in the sidebar, a Settings-style card on "More". */
export function AccountCard({ variant }: { variant: "sidebar" | "list" }) {
  const { user } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    if (!confirm("Sign out of StockKeeper?")) return;
    setSigningOut(true);
    try {
      await api.auth.signOut();
    } finally {
      // Full page load so no data from this session stays in memory.
      window.location.replace("/signin");
    }
  }

  const avatar = (size: string, text: string) => (
    <span className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#a0a0a8] to-[#7c7c84] font-semibold text-white ${size} ${text}`}>
      {user ? initials(user.name) : ""}
    </span>
  );

  if (variant === "sidebar") {
    return (
      <div className="hairline-t flex items-center gap-2 px-1.5 pt-3">
        {avatar("h-8 w-8", "text-[13px]")}
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[14px] font-medium">
            <span className="truncate">{user?.name ?? "…"}</span>
            {user && <RoleBadge role={user.role} />}
          </p>
          <p className="truncate text-[12px] text-label-2">{user?.email ?? ""}</p>
        </div>
        <button className="btn btn-ghost btn-sm shrink-0" onClick={signOut} disabled={signingOut}>
          {signingOut ? "…" : "Sign Out"}
        </button>
      </div>
    );
  }

  return (
    <>
      <h3 className="section-title">Account</h3>
      <div className="card mb-5">
        <div className="flex items-center gap-3 px-3 py-3">
          {avatar("h-12 w-12", "text-[18px]")}
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[17px] font-medium">
              <span className="truncate">{user?.name ?? "…"}</span>
              {user && <RoleBadge role={user.role} />}
            </p>
            <p className="truncate text-[13px] text-label-2">{user?.email ?? ""}</p>
          </div>
        </div>
        <button className="hairline-t block w-full cursor-pointer py-3 text-center text-[17px] text-ios-red active:bg-fill" onClick={signOut} disabled={signingOut}>
          {signingOut ? "Signing out…" : "Sign Out"}
        </button>
      </div>
    </>
  );
}
