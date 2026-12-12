"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useApi, useDebounced } from "@/lib/hooks";
import type { Supplier } from "@/lib/types";
import { SearchField, Segmented } from "@/components/ui/Controls";
import { Alert, Badge, EmptyState, Loading } from "@/components/ui/Feedback";
import { IconChevronRight, IconPlus } from "@/components/ui/Icons";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { SupplierForm } from "./SupplierForm";

const AVATAR_COLORS = ["bg-ios-teal", "bg-ios-indigo", "bg-ios-orange", "bg-ios-pink", "bg-ios-green", "bg-ios-purple", "bg-tint"];

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

export function SuppliersView() {
  const [q, setQ] = useState("");
  const [active, setActive] = useState<"" | "true" | "false">("");
  const [page, setPage] = useState(1);
  const search = useDebounced(q);
  const [editing, setEditing] = useState<Supplier | null | undefined>(undefined);
  const [notice, setNotice] = useState<{ tone: "green" | "red"; text: string } | null>(null);

  const { data, error, loading, reload } = useApi(
    () => api.suppliers.list({ q: search, is_active: active === "" ? undefined : active === "true", page, page_size: 15 }),
    [search, active, page],
  );

  async function remove(s: Supplier) {
    if (!confirm(`Delete supplier "${s.name}"?`)) return;
    try {
      await api.suppliers.remove(s.id);
      setNotice({ tone: "green", text: `Deleted ${s.name}.` });
      // Deleting the only row on the last page would leave an empty page: step back instead.
      if (data?.items.length === 1 && page > 1) setPage(page - 1);
      else reload();
    } catch (e) {
      setNotice({ tone: "red", text: e instanceof ApiError ? e.message : String(e) });
    }
  }

  return (
    <>
      <PageHeader
        title="Suppliers"
        description="Vendors you buy stock from."
        actions={
          <button className="btn btn-primary" onClick={() => setEditing(null)}>
            <IconPlus size={18} strokeWidth={2.4} /> New supplier
          </button>
        }
      />
      {notice && (
        <div className="mb-3">
          <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Alert>
        </div>
      )}

      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <SearchField className="flex-1" value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search name, contact or email" />
        <Segmented
          label="Status"
          className="sm:w-64"
          value={active}
          onChange={(v) => { setActive(v); setPage(1); }}
          options={[
            { value: "", label: "All" },
            { value: "true", label: "Active" },
            { value: "false", label: "Inactive" },
          ]}
        />
      </div>

      <div className="card">
        {error ? (
          <div className="p-3"><Alert>{error.message}</Alert></div>
        ) : !data ? (
          <Loading />
        ) : data.items.length === 0 ? (
          <EmptyState title="No suppliers found" />
        ) : (
          <ul className={loading ? "opacity-60" : ""}>
            {data.items.map((s, i) => (
              <li key={s.id} className="flex items-center gap-2 pl-3">
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[15px] font-semibold text-white ${
                    s.is_active ? AVATAR_COLORS[s.id % AVATAR_COLORS.length] : "bg-ios-gray"
                  }`}
                  aria-hidden
                >
                  {initials(s.name)}
                </span>
                <div className={`flex min-w-0 flex-1 items-center gap-2 py-2 pr-3 ${i ? "hairline-t" : ""}`}>
                  <button className="min-w-0 flex-1 cursor-pointer text-left" onClick={() => setEditing(s)}>
                    <p className="flex items-center gap-2">
                      <span className="truncate font-medium">{s.name}</span>
                      {!s.is_active && <Badge>Inactive</Badge>}
                    </p>
                    <p className="truncate text-[13px] text-label-2">
                      {[s.contact_name, s.email, s.phone].filter(Boolean).join(" · ") || "No contact details"}
                    </p>
                  </button>
                  <span className="hidden text-[13px] text-label-2 sm:inline">
                    {s.product_count} product{s.product_count === 1 ? "" : "s"}
                  </span>
                  <button className="btn btn-destructive btn-sm" onClick={() => remove(s)}>Delete</button>
                  <button className="cursor-pointer" onClick={() => setEditing(s)} aria-label={`Edit ${s.name}`}>
                    <IconChevronRight size={16} strokeWidth={2.4} className="text-label-3" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {data && data.total > 0 && <Pagination page={data.page} pageSize={data.page_size} total={data.total} onChange={setPage} />}
      </div>

      <Modal open={editing !== undefined} title={editing ? editing.name : "New Supplier"} onClose={() => setEditing(undefined)}>
        {editing !== undefined && (
          <SupplierForm
            key={editing?.id ?? "new"}
            supplier={editing}
            onCancel={() => setEditing(undefined)}
            onSaved={(s) => {
              setEditing(undefined);
              setNotice({ tone: "green", text: `Saved ${s.name}.` });
              reload();
            }}
          />
        )}
      </Modal>
    </>
  );
}
