import type { Metadata } from "next";
import { PurchaseOrdersView } from "@/components/purchase-orders/PurchaseOrdersView";

export const metadata: Metadata = { title: "Purchase Orders" };

export default function PurchaseOrdersPage() {
  return <PurchaseOrdersView />;
}
