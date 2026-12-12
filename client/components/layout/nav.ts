import type { ComponentType } from "react";
import {
  IconArrowsUpDown,
  IconBox,
  IconClock,
  IconDoc,
  IconGrid,
  IconPeople,
  IconShield,
  IconTag,
} from "@/components/ui/Icons";
import type { UserRole } from "@/lib/types";

export type NavItem = {
  href: string;
  label: string;
  short: string;
  Icon: ComponentType<{ size?: number }>;
  color: string;
};

/** Shared by the sidebar, the tab bar and the More page (each filters by role via canOpen). */
export const NAV: NavItem[] = [
  { href: "/", label: "Dashboard", short: "Summary", Icon: IconGrid, color: "bg-tint" },
  { href: "/products", label: "Products", short: "Products", Icon: IconBox, color: "bg-ios-orange" },
  { href: "/stock", label: "Stock In / Out", short: "Stock", Icon: IconArrowsUpDown, color: "bg-ios-green" },
  { href: "/purchase-orders", label: "Purchase Orders", short: "Orders", Icon: IconDoc, color: "bg-ios-indigo" },
  { href: "/transactions", label: "Transactions", short: "History", Icon: IconClock, color: "bg-ios-gray" },
  { href: "/suppliers", label: "Suppliers", short: "Suppliers", Icon: IconPeople, color: "bg-ios-teal" },
  { href: "/categories", label: "Categories", short: "Categories", Icon: IconTag, color: "bg-ios-pink" },
  { href: "/team", label: "Team", short: "Team", Icon: IconShield, color: "bg-ios-purple" },
];

/** Routes shown directly in the phone tab bar, per role; the rest live under "More". */
export const TAB_ROUTES: Record<UserRole, string[]> = {
  MANAGER: ["/", "/products", "/stock", "/purchase-orders"],
  STAFF: ["/", "/products", "/stock", "/transactions"],
};
