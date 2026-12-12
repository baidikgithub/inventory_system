import type { Metadata } from "next";
import { StockMovementForm } from "@/components/stock/StockMovementForm";

export const metadata: Metadata = { title: "Stock In / Out" };

export default function StockPage() {
  return <StockMovementForm />;
}
