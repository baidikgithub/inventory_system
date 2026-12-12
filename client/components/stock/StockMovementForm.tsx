"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { api } from "@/lib/api";
import { blankToNull, formatSigned } from "@/lib/format";
import { useSubmit } from "@/lib/hooks";
import { useProductOptions, useSupplierOptions } from "@/lib/lookups";
import type { StockTransaction, TransactionType } from "@/lib/types";
import { Alert, Loading } from "@/components/ui/Feedback";
import { Field } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { IconArrowDown, IconArrowUp, IconSliders } from "@/components/ui/Icons";
import { PullDownMenu } from "@/components/ui/Menu";
import { TxnIcon } from "@/components/ui/TransactionBadge";
import { useAuth } from "@/components/auth/AuthProvider";
import { can } from "@/lib/roles";

type Mode = "receipt" | "issue" | "adjustment";

const MODES: { id: Mode; tab: string; label: string; short: string; help: string; type: TransactionType; icon: ReactNode }[] = [
  { id: "receipt", tab: "Receive", label: "Receive stock", short: "Goods in from a supplier", type: "RECEIPT", icon: <IconArrowDown size={20} />,
    help: "Goods arriving from a supplier. Increases stock." },
  { id: "issue", tab: "Issue", label: "Issue stock", short: "Goods out: sale or internal use", type: "ISSUE", icon: <IconArrowUp size={20} />,
    help: "Goods leaving the store (sale, internal use). Rejected if it would make stock negative." },
  { id: "adjustment", tab: "Adjust", label: "Adjust stock", short: "Stock-take correction or loss", type: "ADJUSTMENT", icon: <IconSliders size={20} />,
    help: "Stock-take correction, damage or loss. Use a negative number to reduce. A reason is required." },
];

const EMPTY = { product_id: "", quantity: "", unit_cost: "", supplier_id: "", reference: "", note: "" };

export function StockMovementForm() {
  const { user } = useAuth();
  // Adjustments correct stock without goods moving, so only managers may make them.
  const modes = can.adjustStock(user) ? MODES : MODES.filter((m) => m.id !== "adjustment");
  const [mode, setMode] = useState<Mode>("receipt");
  const [form, setForm] = useState(EMPTY);
  const [last, setLast] = useState<StockTransaction | null>(null);
  const products = useProductOptions(true);
  const suppliers = useSupplierOptions(true);

  const selected = products.data?.find((p) => String(p.id) === form.product_id);
  const qty = Number(form.quantity);
  const projected = selected && form.quantity !== "" && !Number.isNaN(qty)
    ? selected.quantity_on_hand + (mode === "issue" ? -qty : qty)
    : null;

  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const { submit, submitting, error, fieldErrors, setFieldErrors, reset } = useSubmit(async () => {
    const base = { product_id: Number(form.product_id), reference: blankToNull(form.reference) };
    let txn: StockTransaction;
    if (mode === "receipt") {
      txn = await api.stock.receive({
        ...base,
        quantity: qty,
        unit_cost: form.unit_cost === "" ? null : Number(form.unit_cost),
        supplier_id: form.supplier_id ? Number(form.supplier_id) : null,
        note: blankToNull(form.note),
      });
    } else if (mode === "issue") {
      txn = await api.stock.issue({ ...base, quantity: qty, note: blankToNull(form.note) });
    } else {
      txn = await api.stock.adjust({ ...base, quantity: qty, note: form.note.trim() });
    }
    setLast(txn);
    setForm({ ...EMPTY, product_id: form.product_id });
    products.reload();
  });

  function validate() {
    const errs: Record<string, string> = {};
    if (!form.product_id) errs.product_id = "Choose a product";
    if (form.quantity.trim() === "" || !Number.isInteger(qty)) errs.quantity = "Enter a whole number";
    else if (mode !== "adjustment" && qty <= 0) errs.quantity = "Quantity must be greater than 0";
    else if (mode === "adjustment" && qty === 0) errs.quantity = "Adjustment cannot be 0";
    else if (projected !== null && projected < 0)
      errs.quantity = `Only ${selected!.quantity_on_hand} ${selected!.unit} available`;
    if (mode === "receipt" && form.unit_cost.trim() !== "" && (!Number.isFinite(Number(form.unit_cost)) || Number(form.unit_cost) < 0))
      errs.unit_cost = "Cost must be 0 or more";
    if (mode === "adjustment" && form.note.trim().length < 3) errs.note = "Give a reason (at least 3 characters)";
    return errs;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLast(null);
    const errs = validate();
    if (Object.keys(errs).length) return setFieldErrors(errs);
    await submit();
  }

  function switchMode(m: Mode) {
    setMode(m);
    setLast(null);
    reset();
  }

  const inv = (k: string) => ({ "aria-invalid": !!fieldErrors[k] });

  return (
    <>
      <PageHeader title="Stock In / Out" description="Record goods received, issued, or corrected. Every movement is logged." />

      <PullDownMenu
        label="Movement type"
        className="mb-3 max-w-xl"
        value={mode}
        onChange={switchMode}
        leading={<TxnIcon type={MODES.find((m) => m.id === mode)!.type} size={30} />}
        options={modes.map((m) => ({ value: m.id, label: m.tab, description: m.short, icon: m.icon }))}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {products.loading && !products.data ? (
            <div className="card"><Loading /></div>
          ) : (
            <form onSubmit={onSubmit} noValidate className="space-y-3">
              {products.error && <Alert>{products.error.message}</Alert>}
              {error && <Alert title="Not recorded">{error}</Alert>}
              {last && (
                <Alert tone="green" title="Recorded" onDismiss={() => setLast(null)}>
                  {last.product_sku}: {formatSigned(last.quantity)} → new balance <strong className="text-label">{last.balance_after}</strong>
                </Alert>
              )}

              <section>
                <h3 className="section-title">{MODES.find((m) => m.id === mode)!.label}</h3>
                <div className="card grid gap-3 p-3 sm:grid-cols-2">
                  <Field label="Product" htmlFor="product" required error={fieldErrors.product_id} className="sm:col-span-2">
                    <select id="product" className="input" value={form.product_id} onChange={set("product_id")} {...inv("product_id")}>
                      <option value="">Select a product…</option>
                      {products.data?.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.sku} · {p.name} ({p.quantity_on_hand} {p.unit})
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field
                    label={mode === "adjustment" ? "Quantity change (±)" : "Quantity"}
                    htmlFor="quantity"
                    required
                    error={fieldErrors.quantity}
                    hint={projected !== null ? `Balance after: ${projected} ${selected!.unit}` : undefined}
                  >
                    <input id="quantity" type="number" inputMode="numeric" step="1" min={mode === "adjustment" ? undefined : 1} className="input" value={form.quantity} onChange={set("quantity")} {...inv("quantity")} />
                  </Field>
                  <Field label="Reference" htmlFor="reference" error={fieldErrors.reference} hint="Invoice, requisition or order no.">
                    <input id="reference" className="input" value={form.reference} onChange={set("reference")} />
                  </Field>
                  {mode === "receipt" && (
                    <>
                      <Field label="Unit cost (₹)" htmlFor="unit_cost" error={fieldErrors.unit_cost}>
                        <input id="unit_cost" type="number" inputMode="decimal" min="0" step="0.01" className="input" value={form.unit_cost} onChange={set("unit_cost")} {...inv("unit_cost")} />
                      </Field>
                      <Field label="Supplier" htmlFor="supplier" error={fieldErrors.supplier_id}>
                        <select id="supplier" className="input" value={form.supplier_id} onChange={set("supplier_id")}>
                          <option value="">{selected?.supplier_name ? `Default (${selected.supplier_name})` : "— None —"}</option>
                          {suppliers.data?.map((s) => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                      </Field>
                    </>
                  )}
                  <Field label={mode === "adjustment" ? "Reason" : "Note"} htmlFor="note" required={mode === "adjustment"} error={fieldErrors.note} className="sm:col-span-2">
                    <textarea id="note" rows={2} className="input" value={form.note} onChange={set("note")} {...inv("note")} />
                  </Field>
                </div>
                <p className="mt-1.5 px-3 text-[13px] text-label-2">{MODES.find((m) => m.id === mode)!.help}</p>
              </section>

              <button type="submit" className="btn btn-primary w-full py-2 text-[17px] sm:w-auto sm:px-8" disabled={submitting}>
                {submitting ? "Recording…" : MODES.find((m) => m.id === mode)!.label}
              </button>
            </form>
          )}
        </div>

        <aside>
          <h3 className="section-title">Selected product</h3>
          <div className="card">
            {selected ? (
              <>
                <div className="px-3 pt-3 pb-2 text-center">
                  <p className="text-[13px] text-label-2">{selected.name}</p>
                  <p className="mt-1 text-[44px] leading-none font-bold tabular-nums">
                    {projected !== null && projected !== selected.quantity_on_hand ? projected : selected.quantity_on_hand}
                  </p>
                  <p className="mt-1 text-[13px] text-label-2">
                    {projected !== null && projected !== selected.quantity_on_hand
                      ? `after this movement (now ${selected.quantity_on_hand})`
                      : `${selected.unit} on hand`}
                  </p>
                </div>
                {projected !== null && (
                  <p
                    className={`mx-3 mb-3 rounded-[10px] px-3 py-2 text-center text-[13px] font-medium ${
                      projected < 0
                        ? "bg-ios-red/12 text-ios-red"
                        : projected <= selected.reorder_level
                          ? "bg-ios-orange/12 text-ios-orange"
                          : "bg-ios-green/12 text-ios-green"
                    }`}
                  >
                    {projected < 0 ? "Not allowed: stock can't go negative" : projected <= selected.reorder_level ? "At or below reorder level" : "Healthy stock level"}
                  </p>
                )}
                <dl className="text-[15px]">
                  {[
                    ["SKU", <span key="s" className="font-mono">{selected.sku}</span>],
                    ["Reorder level", selected.reorder_level],
                    ["Supplier", selected.supplier_name ?? "—"],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="hairline-t mx-3 flex justify-between py-2">
                      <dt className="text-label-2">{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              </>
            ) : (
              <p className="px-3 py-6 text-center text-label-2">Choose a product to see its stock.</p>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
