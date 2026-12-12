"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { blankToNull } from "@/lib/format";
import { useSubmit } from "@/lib/hooks";
import type { Category, Product, ProductInput, Supplier } from "@/lib/types";
import { Alert } from "@/components/ui/Feedback";
import { Toggle } from "@/components/ui/Controls";
import { Field } from "@/components/ui/Field";

interface Props {
  product?: Product | null;
  categories: Category[];
  suppliers: Supplier[];
  onSaved: (p: Product) => void;
  onCancel: () => void;
}

export function ProductForm({ product, categories, suppliers, onSaved, onCancel }: Props) {
  const editing = !!product;
  const [form, setForm] = useState({
    sku: product?.sku ?? "",
    name: product?.name ?? "",
    description: product?.description ?? "",
    unit: product?.unit ?? "pcs",
    unit_price: product ? String(product.unit_price) : "0",
    reorder_level: product ? String(product.reorder_level) : "0",
    category_id: product?.category_id ? String(product.category_id) : "",
    supplier_id: product?.supplier_id ? String(product.supplier_id) : "",
    is_active: product?.is_active ?? true,
    initial_quantity: "0",
  });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const { submit, submitting, error, fieldErrors, setFieldErrors } = useSubmit(async (body: ProductInput) => {
    const saved = editing ? await api.products.update(product!.id, body) : await api.products.create(body);
    onSaved(saved);
  });

  function validate(): Record<string, string> {
    const errs: Record<string, string> = {};
    if (!form.sku.trim()) errs.sku = "SKU is required";
    else if (!/^[A-Za-z0-9][A-Za-z0-9\-_.]*$/.test(form.sku.trim())) errs.sku = "Letters, numbers, - _ . only";
    if (!form.name.trim()) errs.name = "Name is required";
    if (!form.unit.trim()) errs.unit = "Unit is required";
    if (form.unit_price.trim() === "" || !Number.isFinite(Number(form.unit_price)) || Number(form.unit_price) < 0)
      errs.unit_price = "Enter a price of 0 or more";
    if (form.reorder_level.trim() === "" || !Number.isInteger(Number(form.reorder_level)) || Number(form.reorder_level) < 0)
      errs.reorder_level = "Enter a whole number of 0 or more";
    if (!editing && (form.initial_quantity.trim() === "" || !Number.isInteger(Number(form.initial_quantity)) || Number(form.initial_quantity) < 0))
      errs.initial_quantity = "Enter a whole number of 0 or more";
    return errs;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) return setFieldErrors(errs);
    const body: ProductInput = {
      sku: form.sku.trim(),
      name: form.name.trim(),
      description: blankToNull(form.description),
      unit: form.unit.trim(),
      unit_price: Number(form.unit_price),
      reorder_level: Number(form.reorder_level),
      category_id: form.category_id ? Number(form.category_id) : null,
      supplier_id: form.supplier_id ? Number(form.supplier_id) : null,
      is_active: form.is_active,
      ...(editing ? {} : { initial_quantity: Number(form.initial_quantity) }),
    };
    await submit(body);
  }

  const inv = (k: string) => ({ "aria-invalid": !!fieldErrors[k] });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-3">
      {error && <Alert>{error}</Alert>}
      <div className="card grid gap-3 p-3 sm:grid-cols-2">
        <Field label="SKU" htmlFor="sku" required error={fieldErrors.sku} hint="Stored in upper case">
          <input id="sku" className="input font-mono" value={form.sku} onChange={set("sku")} {...inv("sku")} />
        </Field>
        <Field label="Name" htmlFor="name" required error={fieldErrors.name}>
          <input id="name" className="input" value={form.name} onChange={set("name")} {...inv("name")} />
        </Field>
        <Field label="Category" htmlFor="category" error={fieldErrors.category_id}>
          <select id="category" className="input" value={form.category_id} onChange={set("category_id")}>
            <option value="">— None —</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Preferred supplier" htmlFor="supplier" error={fieldErrors.supplier_id}>
          <select id="supplier" className="input" value={form.supplier_id} onChange={set("supplier_id")}>
            <option value="">— None —</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {!s.is_active ? " (inactive)" : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Unit price (₹)" htmlFor="unit_price" required error={fieldErrors.unit_price}>
          <input id="unit_price" type="number" min="0" step="0.01" className="input" value={form.unit_price} onChange={set("unit_price")} {...inv("unit_price")} />
        </Field>
        <Field label="Unit of measure" htmlFor="unit" required error={fieldErrors.unit} hint="e.g. pcs, box, kg">
          <input id="unit" className="input" value={form.unit} onChange={set("unit")} {...inv("unit")} />
        </Field>
        <Field label="Reorder level" htmlFor="reorder_level" required error={fieldErrors.reorder_level} hint="Alert when stock falls to this level">
          <input id="reorder_level" type="number" min="0" step="1" className="input" value={form.reorder_level} onChange={set("reorder_level")} {...inv("reorder_level")} />
        </Field>
        {editing ? (
          <Field label="Quantity on hand" htmlFor="qoh" hint="Change stock from the Stock In / Out page">
            <input id="qoh" className="input" value={product!.quantity_on_hand} disabled />
          </Field>
        ) : (
          <Field label="Opening stock" htmlFor="initial_quantity" error={fieldErrors.initial_quantity} hint="Recorded as an opening adjustment">
            <input id="initial_quantity" type="number" min="0" step="1" className="input" value={form.initial_quantity} onChange={set("initial_quantity")} {...inv("initial_quantity")} />
          </Field>
        )}
        <Field label="Description" htmlFor="description" className="sm:col-span-2">
          <textarea id="description" rows={2} className="input" value={form.description} onChange={set("description")} />
        </Field>
      </div>
      <div className="card px-3 py-2">
        <Toggle
          label="Active"
          description="Inactive products cannot be received or issued"
          checked={form.is_active}
          onChange={(v) => setForm((f) => ({ ...f, is_active: v }))}
        />
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "Saving…" : editing ? "Save changes" : "Create product"}
        </button>
      </div>
    </form>
  );
}
