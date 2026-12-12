"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { blankToNull } from "@/lib/format";
import { useSubmit } from "@/lib/hooks";
import type { Supplier, SupplierInput } from "@/lib/types";
import { Alert } from "@/components/ui/Feedback";
import { Toggle } from "@/components/ui/Controls";
import { Field } from "@/components/ui/Field";

interface Props {
  supplier?: Supplier | null;
  onSaved: (s: Supplier) => void;
  onCancel: () => void;
}

export function SupplierForm({ supplier, onSaved, onCancel }: Props) {
  const [form, setForm] = useState({
    name: supplier?.name ?? "",
    contact_name: supplier?.contact_name ?? "",
    email: supplier?.email ?? "",
    phone: supplier?.phone ?? "",
    address: supplier?.address ?? "",
    is_active: supplier?.is_active ?? true,
  });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const { submit, submitting, error, fieldErrors, setFieldErrors } = useSubmit(async (body: SupplierInput) => {
    onSaved(supplier ? await api.suppliers.update(supplier.id, body) : await api.suppliers.create(body));
  });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = "Name is required";
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = "Enter a valid email address";
    if (form.phone.trim() && !/^[0-9+()\-\s.]{5,50}$/.test(form.phone.trim())) errs.phone = "Digits, spaces and + ( ) - only";
    if (Object.keys(errs).length) return setFieldErrors(errs);
    await submit({
      name: form.name.trim(),
      contact_name: blankToNull(form.contact_name),
      email: blankToNull(form.email),
      phone: blankToNull(form.phone),
      address: blankToNull(form.address),
      is_active: form.is_active,
    });
  }

  const inv = (k: string) => ({ "aria-invalid": !!fieldErrors[k] });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-3">
      {error && <Alert>{error}</Alert>}
      <div className="card grid gap-3 p-3 sm:grid-cols-2">
        <Field label="Company name" htmlFor="s-name" required error={fieldErrors.name} className="sm:col-span-2">
          <input id="s-name" className="input" value={form.name} onChange={set("name")} {...inv("name")} />
        </Field>
        <Field label="Contact person" htmlFor="s-contact" error={fieldErrors.contact_name}>
          <input id="s-contact" className="input" value={form.contact_name} onChange={set("contact_name")} />
        </Field>
        <Field label="Phone" htmlFor="s-phone" error={fieldErrors.phone}>
          <input id="s-phone" type="tel" className="input" value={form.phone} onChange={set("phone")} {...inv("phone")} />
        </Field>
        <Field label="Email" htmlFor="s-email" error={fieldErrors.email} className="sm:col-span-2">
          <input id="s-email" type="email" className="input" value={form.email} onChange={set("email")} {...inv("email")} />
        </Field>
        <Field label="Address" htmlFor="s-address" className="sm:col-span-2">
          <textarea id="s-address" rows={2} className="input" value={form.address} onChange={set("address")} />
        </Field>
      </div>
      <div className="card px-3 py-2">
        <Toggle
          label="Active"
          description="Inactive suppliers cannot get new purchase orders"
          checked={form.is_active}
          onChange={(v) => setForm((f) => ({ ...f, is_active: v }))}
        />
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "Saving…" : supplier ? "Save changes" : "Create supplier"}
        </button>
      </div>
    </form>
  );
}
