"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { formatDateTime, formatMoney, formatSigned } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import type { Product } from "@/lib/types";
import { Alert, EmptyState, Loading } from "@/components/ui/Feedback";
import { Pagination } from "@/components/ui/Pagination";
import { TransactionBadge } from "@/components/ui/TransactionBadge";

export function ProductHistory({ product }: { product: Product }) {
  const [page, setPage] = useState(1);
  const { data, error } = useApi(() => api.products.history(product.id, page), [product.id, page]);

  if (error) return <Alert>{error.message}</Alert>;
  if (!data) return <Loading />;
  if (data.total === 0) return <EmptyState title="No stock movements recorded yet" />;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          ["On hand", `${product.quantity_on_hand} ${product.unit}`],
          ["Reorder at", String(product.reorder_level)],
          ["Movements", String(data.total)],
        ].map(([k, v]) => (
          <div key={k} className="card px-3 py-2">
            <p className="text-[20px] font-bold tabular-nums">{v}</p>
            <p className="text-[12px] text-label-2">{k}</p>
          </div>
        ))}
      </div>
      <div className="card">
      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>When</th>
              <th>Type</th>
              <th className="text-right">Qty</th>
              <th className="text-right">Balance</th>
              <th>Cost</th>
              <th>Reference / note</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((t) => (
              <tr key={t.id}>
                <td className="whitespace-nowrap text-label-2">{formatDateTime(t.created_at)}</td>
                <td><TransactionBadge type={t.type} /></td>
                <td className={`text-right font-medium tabular-nums ${t.quantity < 0 ? "text-ios-red" : "text-ios-green"}`}>
                  {formatSigned(t.quantity)}
                </td>
                <td className="text-right tabular-nums">{t.balance_after}</td>
                <td className="tabular-nums">{t.unit_cost != null ? formatMoney(t.unit_cost) : "—"}</td>
                <td className="text-label-2">
                  {[t.po_number, t.reference !== t.po_number ? t.reference : null, t.note].filter(Boolean).join(" · ") || "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={data.page} pageSize={data.page_size} total={data.total} onChange={setPage} />
      </div>
    </div>
  );
}
