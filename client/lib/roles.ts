import type { User, UserRole } from "./types";

/**
 * Who can open which page and do what. The server enforces the same rules on every API call
 * (server/app/api/router.py and MANAGER_ONLY); this file only decides what the UI shows.
 *
 *   Staff:    Dashboard, Products (view), Stock In / Out (receive, issue), Transactions
 *   Manager:  everything above, plus Purchase Orders, Suppliers, Categories, Team,
 *             stock adjustments, and creating / editing / deleting products
 */
export const ROLE_LABEL: Record<UserRole, string> = { MANAGER: "Manager", STAFF: "Staff" };

/** Pages under app/(app)/(manager)/. Everything else under app/(app)/ is open to staff too. */
export const MANAGER_ROUTES = ["/purchase-orders", "/suppliers", "/categories", "/team"];

export const isManager = (user: User | null | undefined) => user?.role === "MANAGER";

export function canOpen(user: User | null | undefined, href: string) {
  return isManager(user) || !MANAGER_ROUTES.some((r) => href === r || href.startsWith(`${r}/`));
}

export const can = {
  editProducts: isManager,
  adjustStock: isManager,
  managePurchaseOrders: isManager,
  manageTeam: isManager,
};
