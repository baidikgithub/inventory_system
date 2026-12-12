"use client";

import { useState, type FormEvent } from "react";
import { api, ApiError } from "@/lib/api";
import { blankToNull } from "@/lib/format";
import { useApi, useSubmit } from "@/lib/hooks";
import type { Category } from "@/lib/types";
import { IconTile } from "@/components/ui/Controls";
import { Alert, EmptyState, Loading } from "@/components/ui/Feedback";
import { IconTag } from "@/components/ui/Icons";
import { Field } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";

const TAG_COLORS = ["bg-ios-pink", "bg-ios-orange", "bg-ios-teal", "bg-ios-indigo", "bg-ios-green", "bg-ios-purple", "bg-tint"];

export function CategoriesView() {
  const { data, error, reload } = useApi(() => api.categories.list(), []);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState({ name: "", description: "" });
  const [notice, setNotice] = useState<{ tone: "green" | "red"; text: string } | null>(null);

  const save = useSubmit(async () => {
    const body = { name: form.name.trim(), description: blankToNull(form.description) };
    const saved = editing ? await api.categories.update(editing.id, body) : await api.categories.create(body);
    setNotice({ tone: "green", text: `Saved "${saved.name}".` });
    startNew();
    reload();
  });

  function startNew() {
    setEditing(null);
    setForm({ name: "", description: "" });
    save.reset();
  }

  function startEdit(c: Category) {
    setEditing(c);
    setForm({ name: c.name, description: c.description ?? "" });
    save.reset();
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return save.setFieldErrors({ name: "Name is required" });
    await save.submit();
  }

  async function remove(c: Category) {
    if (!confirm(`Delete category "${c.name}"?`)) return;
    try {
      await api.categories.remove(c.id);
      setNotice({ tone: "green", text: `Deleted "${c.name}".` });
      if (editing?.id === c.id) startNew();
      reload();
    } catch (e) {
      setNotice({ tone: "red", text: e instanceof ApiError ? e.message : String(e) });
    }
  }

  return (
    <>
      <PageHeader title="Categories" description="Group products for filtering and reporting." />
      {notice && (
        <div className="mb-3">
          <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Alert>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h3 className="section-title">All categories</h3>
          <div className="card">
          {error ? (
            <div className="p-3"><Alert>{error.message}</Alert></div>
          ) : !data ? (
            <Loading />
          ) : data.length === 0 ? (
            <EmptyState title="No categories yet" />
          ) : (
            <ul>
              {data.map((c, i) => (
                <li key={c.id} className={`flex items-center gap-2 pl-3 ${editing?.id === c.id ? "bg-tint/10" : ""}`}>
                  <IconTile color={TAG_COLORS[c.id % TAG_COLORS.length]}>
                    <IconTag size={17} />
                  </IconTile>
                  <div className={`flex min-w-0 flex-1 items-center gap-2 py-2 pr-3 ${i ? "hairline-t" : ""}`}>
                    <button className="min-w-0 flex-1 cursor-pointer text-left" onClick={() => startEdit(c)}>
                      <p className="truncate font-medium">{c.name}</p>
                      {c.description && <p className="truncate text-[13px] text-label-2">{c.description}</p>}
                    </button>
                    <span className="rounded-full bg-fill px-2 py-0.5 text-[13px] text-label-2 tabular-nums">{c.product_count}</span>
                    <button className="btn btn-destructive btn-sm" onClick={() => remove(c)}>Delete</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          </div>
          <p className="mt-1.5 px-3 text-[13px] text-label-2">Tap a category to edit it. Categories in use can’t be deleted.</p>
        </div>

        <form onSubmit={onSubmit} noValidate className="h-fit space-y-2">
          <h3 className="section-title">{editing ? `Edit "${editing.name}"` : "New category"}</h3>
          <div className="card space-y-3 p-3">
          {save.error && <Alert>{save.error}</Alert>}
          <Field label="Name" htmlFor="c-name" required error={save.fieldErrors.name}>
            <input id="c-name" className="input" value={form.name} aria-invalid={!!save.fieldErrors.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          </Field>
          <Field label="Description" htmlFor="c-desc">
            <textarea id="c-desc" rows={3} className="input" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </Field>
          </div>
          <div className="flex justify-end gap-2">
            {editing && <button type="button" className="btn btn-secondary" onClick={startNew}>Cancel</button>}
            <button type="submit" className="btn btn-primary" disabled={save.submitting}>
              {save.submitting ? "Saving…" : editing ? "Save" : "Add category"}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
