"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { formatDateTime, formatMoney, formatNumber } from "@/lib/format";
import { useApi, useDebounced } from "@/lib/hooks";
import { useProductOptions, useSupplierOptions } from "@/lib/lookups";
import { SearchField } from "@/components/ui/Controls";
import { Alert, EmptyState, Loading } from "@/components/ui/Feedback";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { TxnIcon } from "@/components/ui/TransactionBadge";

export function TransactionsView() {
  const [q, setQ] = useState("");
  const [productId, setProductId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const search = useDebounced(q);

  const products = useProductOptions(false);
  const suppliers = useSupplierOptions();
  const { data, error, loading } = useApi(
    () =>
      api.transactions.list({
        q: search,
        product_id: productId ? Number(productId) : undefined,
        supplier_id: supplierId ? Number(supplierId) : undefined,
        // Interpret the date inputs as whole local days.
        date_from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
        date_to: to ? new Date(`${to}T23:59:59.999`).toISOString() : undefined,
        page,
        page_size: 20,
      }),
    [search, productId, supplierId, from, to, page],
  );

  const f =
    <T,>(setter: (v: T) => void) =>
    (v: T) => {
      setter(v);
      setPage(1);
    };

  const hasFilters = q || productId || supplierId || from || to;

  return (
    <>
      <PageHeader title="Transactions" description="The complete, append-only history of every stock movement." />
      <div className="mb-3 space-y-2">
        <SearchField value={q} onChange={f(setQ)} placeholder="Search product, reference or note" />
      </div>

      <div className="card overflow-hidden">
        <div className="grid grid-cols-2 gap-2 hairline-b p-3 lg:grid-cols-4">
          <select className="input" value={productId} onChange={(e) => f(setProductId)(e.target.value)} aria-label="Product">
            <option value="">All products</option>
            {products.data?.map((p) => <option key={p.id} value={p.id}>{p.sku}</option>)}
          </select>
          <select className="input" value={supplierId} onChange={(e) => f(setSupplierId)(e.target.value)} aria-label="Supplier">
            <option value="">All suppliers</option>
            {suppliers.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input type="date" className="input" value={from} max={to || undefined} onChange={(e) => f(setFrom)(e.target.value)} aria-label="From date" />
          <input type="date" className="input" value={to} min={from || undefined} onChange={(e) => f(setTo)(e.target.value)} aria-label="To date" />
        </div>
        {hasFilters && (
          <div className="hairline-b px-3 py-2 text-right">
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setQ(""); setProductId(""); setSupplierId(""); setFrom(""); setTo(""); setPage(1);
              }}
            >
              Clear filters
            </button>
          </div>
        )}

        {error ? (
          <div className="p-3"><Alert>{error.message}</Alert></div>
        ) : !data ? (
          <Loading />
        ) : data.items.length === 0 ? (
          <EmptyState title="No transactions match these filters" />
        ) : (
          <>
          <ul className={`md:hidden ${loading ? "opacity-60" : ""}`}>
            {data.items.map((t, i) => (
              <li key={t.id} className="flex items-center gap-2 pl-3">
                <TxnIcon type={t.type} />
                <div className={`flex min-w-0 flex-1 items-center justify-between gap-2 py-2 pr-3 ${i ? "hairline-t" : ""}`}>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{t.product_name}</p>
                    <p className="truncate text-[13px] text-label-2">
                      {formatDateTime(t.created_at)}
                      {(t.po_number ?? t.reference) && <> · {t.po_number ?? t.reference}</>}
                    </p>
                    {t.note && <p className="truncate text-[13px] text-label-3">{t.note}</p>}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={`font-semibold tabular-nums ${t.quantity < 0 ? "text-ios-red" : "text-ios-green"}`}>{formatNumber(Math.abs(t.quantity))}</p>
                    <p className="text-[12px] text-label-2 tabular-nums">bal. {t.balance_after}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <div className={`hidden overflow-x-auto md:block ${loading ? "opacity-60" : ""}`}>
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Product</th>
                  <th className="text-right">Qty</th>
                  <th className="text-right">Balance</th>
                  <th>Unit cost</th>
                  <th>Supplier</th>
                  <th>Reference</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((t) => (
                  <tr key={t.id}>
                    <td className="whitespace-nowrap text-label-2">{formatDateTime(t.created_at)}</td>
                    <td>
                      <span className="font-medium">{t.product_name}</span>
                      <span className="block font-mono text-xs text-label-2">{t.product_sku}</span>
                    </td>
                    <td className={`text-right font-medium tabular-nums ${t.quantity < 0 ? "text-ios-red" : "text-ios-green"}`}>{formatNumber(Math.abs(t.quantity))}</td>
                    <td className="text-right tabular-nums">{t.balance_after}</td>
                    <td className="tabular-nums">{t.unit_cost != null ? formatMoney(t.unit_cost) : "—"}</td>
                    <td>{t.supplier_name ?? "—"}</td>
                    <td className="whitespace-nowrap">{t.po_number ?? t.reference ?? "—"}</td>
                    <td className="max-w-xs truncate text-label-2" title={t.note ?? undefined}>{t.note ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
        {data && data.total > 0 && <Pagination page={data.page} pageSize={data.page_size} total={data.total} onChange={setPage} />}
      </div>
    </>
  );
}
