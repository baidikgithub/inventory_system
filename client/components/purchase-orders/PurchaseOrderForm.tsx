"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { blankToNull, formatMoney, todayIso } from "@/lib/format";
import { useSubmit } from "@/lib/hooks";
import type { Product, PurchaseOrder, PurchaseOrderInput, Supplier } from "@/lib/types";
import { Alert } from "@/components/ui/Feedback";
import { Field } from "@/components/ui/Field";

interface Line {
  key: number;
  product_id: string;
  quantity: string;
  unit_cost: string;
}

interface Props {
  po?: PurchaseOrder | null;
  suppliers: Supplier[];
  products: Product[];
  onSaved: (po: PurchaseOrder) => void;
  onCancel: () => void;
}

let nextKey = 1;
const newLine = (): Line => ({ key: nextKey++, product_id: "", quantity: "1", unit_cost: "" });

export function PurchaseOrderForm({ po, suppliers, products, onSaved, onCancel }: Props) {
  const editing = !!po;
  const [supplierId, setSupplierId] = useState(po ? String(po.supplier_id) : "");
  const [orderDate, setOrderDate] = useState(po?.order_date ?? todayIso());
  const [expectedDate, setExpectedDate] = useState(po?.expected_date ?? "");
  const [notes, setNotes] = useState(po?.notes ?? "");
  const [lines, setLines] = useState<Line[]>(
    po
      ? po.items.map((i) => ({ key: nextKey++, product_id: String(i.product_id), quantity: String(i.quantity), unit_cost: String(i.unit_cost) }))
      : [newLine()],
  );

  const { submit, submitting, error, fieldErrors, setFieldErrors } = useSubmit(async (body: PurchaseOrderInput) => {
    onSaved(
      editing
        ? await api.purchaseOrders.update(po!.id, { expected_date: body.expected_date, notes: body.notes, items: body.items })
        : await api.purchaseOrders.create(body),
    );
  });

  // Products already on the PO stay selectable even if they were deactivated since, otherwise
  // their lines would show as blank and be dropped on save.
  const known = new Set(products.map((p) => p.id));
  const extra = (po?.items ?? [])
    .filter((i) => !known.has(i.product_id))
    .map((i) => ({ id: i.product_id, sku: i.product_sku, name: `${i.product_name} (inactive)`, supplier_id: po!.supplier_id, quantity_on_hand: null as number | null, unit_price: i.unit_cost }));
  type Option = { id: number; sku: string; name: string; supplier_id: number | null; quantity_on_hand: number | null; unit_price: number };
  const options: Option[] = [...products, ...extra];

  // Suggest the supplier's products first, then the rest.
  const sortedProducts = [...options].sort(
    (a, b) => Number(b.supplier_id === Number(supplierId)) - Number(a.supplier_id === Number(supplierId)) || a.name.localeCompare(b.name),
  );

  function updateLine(key: number, patch: Partial<Line>) {
    setLines((ls) =>
      ls.map((l) => {
        if (l.key !== key) return l;
        const next = { ...l, ...patch };
        // Prefill cost from the product's price when a product is first chosen.
        if (patch.product_id && !l.unit_cost) {
          const p = options.find((x) => String(x.id) === patch.product_id);
          if (p) next.unit_cost = String(p.unit_price);
        }
        return next;
      }),
    );
  }

  const total = lines.reduce((sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.unit_cost) || 0), 0);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!supplierId) errs.supplier_id = "Choose a supplier";
    if (expectedDate && expectedDate < orderDate) errs.expected_date = "Cannot be before the order date";
    const chosen = lines.filter((l) => l.product_id);
    if (chosen.length === 0) errs.items = "Add at least one product";
    const ids = chosen.map((l) => l.product_id);
    if (new Set(ids).size !== ids.length) errs.items = "Each product can appear only once";
    for (const l of chosen) {
      if (l.quantity.trim() === "" || !Number.isInteger(Number(l.quantity)) || Number(l.quantity) <= 0)
        errs.items = "Quantities must be whole numbers above 0";
      const cost = Number(l.unit_cost);
      if (l.unit_cost.trim() === "" || !Number.isFinite(cost) || cost < 0) errs.items = "Every line needs a unit cost of 0 or more";
    }
    if (Object.keys(errs).length) return setFieldErrors(errs);

    await submit({
      supplier_id: Number(supplierId),
      order_date: orderDate,
      expected_date: expectedDate || null,
      notes: blankToNull(notes),
      items: chosen.map((l) => ({ product_id: Number(l.product_id), quantity: Number(l.quantity), unit_cost: Number(l.unit_cost) })),
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-3">
      {error && <Alert>{error}</Alert>}
      <div className="card grid gap-3 p-3 sm:grid-cols-3">
        <Field label="Supplier" htmlFor="po-supplier" required error={fieldErrors.supplier_id}>
          <select id="po-supplier" className="input" value={supplierId} disabled={editing} aria-invalid={!!fieldErrors.supplier_id} onChange={(e) => setSupplierId(e.target.value)}>
            <option value="">Select…</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Order date" htmlFor="po-date" required error={fieldErrors.order_date}>
          <input id="po-date" type="date" className="input" value={orderDate} disabled={editing} onChange={(e) => setOrderDate(e.target.value)} />
        </Field>
        <Field label="Expected delivery" htmlFor="po-expected" error={fieldErrors.expected_date}>
          <input id="po-expected" type="date" className="input" min={orderDate} value={expectedDate} aria-invalid={!!fieldErrors.expected_date} onChange={(e) => setExpectedDate(e.target.value)} />
        </Field>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="px-3 text-[13px] tracking-wide text-label-2 uppercase">Items <span className="text-ios-red">*</span></span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setLines((ls) => [...ls, newLine()])}>
            + Add line
          </button>
        </div>
        <div className="overflow-hidden card">
          <table className="table">
            <thead>
              <tr>
                <th>Product</th>
                <th className="w-28">Qty</th>
                <th className="w-36">Unit cost (₹)</th>
                <th className="w-32 text-right">Line total</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.key}>
                  <td>
                    <select className="input" value={l.product_id} onChange={(e) => updateLine(l.key, { product_id: e.target.value })} aria-label="Product">
                      <option value="">Select product…</option>
                      {sortedProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.sku} · {p.name}{p.quantity_on_hand !== null ? ` (on hand ${p.quantity_on_hand})` : ""}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td><input type="number" min="1" step="1" className="input" value={l.quantity} onChange={(e) => updateLine(l.key, { quantity: e.target.value })} aria-label="Quantity" /></td>
                  <td><input type="number" min="0" step="0.01" className="input" value={l.unit_cost} onChange={(e) => updateLine(l.key, { unit_cost: e.target.value })} aria-label="Unit cost" /></td>
                  <td className="text-right tabular-nums">{formatMoney((Number(l.quantity) || 0) * (Number(l.unit_cost) || 0))}</td>
                  <td>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} aria-label="Remove line">
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3} className="px-3 py-2 text-right text-sm font-medium">Total</td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatMoney(total)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        {fieldErrors.items && <p className="mt-1 text-xs text-ios-red">{fieldErrors.items}</p>}
      </div>

      <Field label="Notes" htmlFor="po-notes" className="card p-3">
        <textarea id="po-notes" rows={2} className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "Saving…" : editing ? "Save changes" : "Create purchase order"}
        </button>
      </div>
    </form>
  );
}
