import type { PurchaseOrderStatus, TransactionType } from "@/lib/types";
import { IconTile } from "./Controls";
import { Badge, type Tone } from "./Feedback";
import { IconArrowDown, IconArrowUp, IconSliders } from "./Icons";

const txnTone: Record<TransactionType, Tone> = { RECEIPT: "green", ISSUE: "blue", ADJUSTMENT: "amber" };
const txnLabel: Record<TransactionType, string> = { RECEIPT: "Receipt", ISSUE: "Issue", ADJUSTMENT: "Adjustment" };

export function TransactionBadge({ type }: { type: TransactionType }) {
  return <Badge tone={txnTone[type]}>{txnLabel[type]}</Badge>;
}

/** Coloured rounded-square icon for a movement type (green in, blue out, orange adjust). */
export function TxnIcon({ type, size = 34 }: { type: TransactionType; size?: number }) {
  const s = Math.round(size * 0.53);
  if (type === "RECEIPT")
    return <IconTile color="bg-ios-green" size={size}><IconArrowDown size={s} strokeWidth={2.2} /></IconTile>;
  if (type === "ISSUE")
    return <IconTile color="bg-tint" size={size}><IconArrowUp size={s} strokeWidth={2.2} /></IconTile>;
  return <IconTile color="bg-ios-orange" size={size}><IconSliders size={s} strokeWidth={2.2} /></IconTile>;
}

const poTone: Record<PurchaseOrderStatus, Tone> = { ORDERED: "blue", RECEIVED: "green", CANCELLED: "slate" };

export function PoStatusBadge({ status }: { status: PurchaseOrderStatus }) {
  return <Badge tone={poTone[status]}>{status.charAt(0) + status.slice(1).toLowerCase()}</Badge>;
}

export function StockBadge({ qty, reorder }: { qty: number; reorder: number }) {
  if (qty === 0) return <Badge tone="red">Out of stock</Badge>;
  if (qty <= reorder) return <Badge tone="amber">Low</Badge>;
  return <Badge tone="green">In stock</Badge>;
}
