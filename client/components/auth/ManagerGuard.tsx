"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { isManager } from "@/lib/roles";
import { Loading } from "@/components/ui/Feedback";
import { IconShield } from "@/components/ui/Icons";
import { useAuth } from "./AuthProvider";

/**
 * Wraps every page in app/(app)/(manager)/. Staff who open one by URL see this notice instead.
 * (The API refuses their requests anyway; this keeps the screen honest.)
 */
export function ManagerGuard({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (isManager(user)) return <>{children}</>;
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-[18px] bg-ios-indigo text-white">
        <IconShield size={34} />
      </span>
      <h1 className="text-[22px] font-bold">Managers only</h1>
      <p className="mt-1 max-w-sm text-[15px] text-label-2">
        This page is for managers. Ask a manager if you need something changed here.
      </p>
      <Link href="/" className="btn btn-primary mt-5">Back to Dashboard</Link>
    </div>
  );
}
