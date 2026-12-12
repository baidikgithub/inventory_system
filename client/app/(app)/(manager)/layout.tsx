import type { ReactNode } from "react";
import { ManagerGuard } from "@/components/auth/ManagerGuard";

/** Manager-only pages: Purchase Orders, Suppliers, Categories, Team. */
export default function ManagerLayout({ children }: { children: ReactNode }) {
  return <ManagerGuard>{children}</ManagerGuard>;
}
