"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { useApi, useDebounced } from "@/lib/hooks";
import { useProductOptions, useSupplierOptions } from "@/lib/lookups";
import type { PurchaseOrder } from "@/lib/types";
import { SearchField } from "@/components/ui/Controls";
import { Alert, EmptyState, Loading } from "@/components/ui/Feedback";
import { IconChevronRight, IconPlus } from "@/components/ui/Icons";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { PoStatusBadge } from "@/components/ui/TransactionBadge";
import { PurchaseOrderForm } from "./PurchaseOrderForm";

export function PurchaseOrdersView() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const search = useDebounced(q);

  const [formFor, setFormFor] = useState<PurchaseOrder | null | undefined>(undefined);
  const [viewing, setViewing] = useState<PurchaseOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "green" | "red"; text: string } | null>(null);

  const suppliers = useSupplierOptions(true);
  const products = useProductOptions(true);
  const { data, error, loading, reload } = useApi(
    () => api.purchaseOrders.list({ q: search, page, page_size: 15 }),
    [search, page],
  );

  function openPo(po: PurchaseOrder) {
    setNotice(null);
    setViewing(po);
  }

  async function act(po: PurchaseOrder, action: "receive" | "cancel" | "delete") {
    const prompts = {
      receive: `Receive all items on ${po.po_number} into stock?`,
      cancel: `Cancel ${po.po_number}?`,
      delete: `Delete ${po.po_number}? This cannot be undone.`,
    };
    if (!confirm(prompts[action])) return;
    setBusy(true);
    try {
      if (action === "delete") {
        await api.purchaseOrders.remove(po.id);
        setViewing(null);
        setNotice({ tone: "green", text: `Deleted ${po.po_number}.` });
        if (data?.items.length === 1 && page > 1) {
          setPage(page - 1); // don't leave an empty last page
          return;
        }
      } else {
        const updated = action === "receive" ? await api.purchaseOrders.receive(po.id) : await api.purchaseOrders.cancel(po.id);
        setViewing(updated);
        setNotice({
          tone: "green",
          text: action === "receive" ? `${po.po_number} received: stock updated for ${po.items.length} product(s).` : `${po.po_number} cancelled.`,
        });
        if (action === "receive") products.reload();
      }
      reload();
    } catch (e) {
      setNotice({ tone: "red", text: e instanceof ApiError ? e.message : String(e) });
      // The PO may have changed elsewhere (e.g. received in another tab): show its real state.
      reload();
      api.purchaseOrders.get(po.id).then(setViewing, () => setViewing(null));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Purchase Orders"
        description="Order from suppliers, then receive the whole order into stock in one step."
        actions={<button className="btn btn-primary" onClick={() => setFormFor(null)}><IconPlus size={18} strokeWidth={2.4} /> New order</button>}
      />
      {notice && (
        <div className="mb-3">
          <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Alert>
        </div>
      )}

      <div className="mb-3 flex flex-col gap-2 lg:flex-row">
        <SearchField className="flex-1" value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search PO number or supplier" />
      </div>

      <div className="card overflow-hidden">
        {error ? (
          <div className="p-3"><Alert>{error.message}</Alert></div>
        ) : !data ? (
          <Loading />
        ) : data.items.length === 0 ? (
          <EmptyState title="No purchase orders found" />
        ) : (
          <>
          <ul className={`md:hidden ${loading ? "opacity-60" : ""}`}>
            {data.items.map((po, i) => (
              <li key={po.id} className="pl-3">
                <button className={`flex w-full cursor-pointer items-center gap-2 py-2 pr-3 text-left ${i ? "hairline-t" : ""}`} onClick={() => openPo(po)}>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2">
                      <span className="truncate font-medium">{po.supplier_name}</span>
                      <PoStatusBadge status={po.status} />
                    </p>
                    <p className="truncate text-[13px] text-label-2">
                      <span className="font-mono">{po.po_number}</span> · {formatDate(po.order_date)} · {po.items.length} line{po.items.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums">{formatMoney(po.total_amount)}</span>
                  <IconChevronRight size={16} strokeWidth={2.4} className="text-label-3" />
                </button>
              </li>
            ))}
          </ul>
          <div className={`hidden overflow-x-auto md:block ${loading ? "opacity-60" : ""}`}>
            <table className="table">
              <thead>
                <tr>
                  <th>PO number</th>
                  <th>Supplier</th>
                  <th>Ordered</th>
                  <th>Expected</th>
                  <th className="text-right">Lines</th>
                  <th className="text-right">Total</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((po) => (
                  <tr key={po.id} className="cursor-pointer" onClick={() => openPo(po)}>
                    <td className="font-mono text-xs font-medium">{po.po_number}</td>
                    <td>{po.supplier_name}</td>
                    <td className="whitespace-nowrap">{formatDate(po.order_date)}</td>
                    <td className="whitespace-nowrap">{formatDate(po.expected_date)}</td>
                    <td className="text-right tabular-nums">{po.items.length}</td>
                    <td className="text-right tabular-nums">{formatMoney(po.total_amount)}</td>
                    <td><PoStatusBadge status={po.status} /></td>
                    <td className="text-right"><IconChevronRight size={16} strokeWidth={2.4} className="inline text-label-3" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
        {data && data.total > 0 && <Pagination page={data.page} pageSize={data.page_size} total={data.total} onChange={setPage} />}
      </div>

      <Modal open={formFor !== undefined} title={formFor ? `Edit ${formFor.po_number}` : "New purchase order"} onClose={() => setFormFor(undefined)} size="xl">
        {formFor !== undefined && (
          <PurchaseOrderForm
            key={formFor?.id ?? "new"}
            po={formFor}
            suppliers={suppliers.data ?? []}
            products={products.data ?? []}
            onCancel={() => setFormFor(undefined)}
            onSaved={(po) => {
              setFormFor(undefined);
              setViewing(po);
              setNotice({ tone: "green", text: `Saved ${po.po_number}.` });
              reload();
            }}
          />
        )}
      </Modal>

      <Modal open={!!viewing} title={viewing ? `${viewing.po_number} · ${viewing.supplier_name}` : ""} onClose={() => setViewing(null)} size="lg">
        {viewing && (
          <div className="space-y-3">
            {/* The page-level notice is hidden behind this sheet, so repeat it here. */}
            {notice && (
              <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>
                {notice.text}
              </Alert>
            )}
            <div className="card flex flex-wrap items-center gap-x-6 gap-y-1 px-3 py-2 text-[15px]">
              <PoStatusBadge status={viewing.status} />
              <span><span className="text-label-2">Ordered:</span> {formatDate(viewing.order_date)}</span>
              <span><span className="text-label-2">Expected:</span> {formatDate(viewing.expected_date)}</span>
              {viewing.received_at && <span><span className="text-label-2">Received:</span> {formatDateTime(viewing.received_at)}</span>}
            </div>
            {viewing.notes && <p className="card px-3 py-2 text-[15px] text-label-2">{viewing.notes}</p>}
            <div className="overflow-hidden card">
              <table className="table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th className="text-right">Qty</th>
                    <th className="text-right">Unit cost</th>
                    <th className="text-right">Line total</th>
                  </tr>
                </thead>
                <tbody>
                  {viewing.items.map((i) => (
                    <tr key={i.id}>
                      <td><span className="font-medium">{i.product_name}</span> <span className="font-mono text-xs text-label-2">{i.product_sku}</span></td>
                      <td className="text-right tabular-nums">{i.quantity}</td>
                      <td className="text-right tabular-nums">{formatMoney(i.unit_cost)}</td>
                      <td className="text-right tabular-nums">{formatMoney(i.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3} className="px-3 py-2 text-right font-medium">Total</td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatMoney(viewing.total_amount)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {viewing.status !== "RECEIVED" && (
                <button className="btn btn-destructive" disabled={busy} onClick={() => act(viewing, "delete")}>Delete</button>
              )}
              {viewing.status === "ORDERED" && (
                <>
                  <button className="btn btn-secondary" disabled={busy} onClick={() => act(viewing, "cancel")}>Cancel order</button>
                  <button className="btn btn-secondary" disabled={busy} onClick={() => { setFormFor(viewing); setViewing(null); }}>Edit</button>
                  <button className="btn btn-primary" disabled={busy} onClick={() => act(viewing, "receive")}>
                    {busy ? "Working…" : "Receive into stock"}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
