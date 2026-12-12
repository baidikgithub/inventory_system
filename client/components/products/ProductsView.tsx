"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useApi, useDebounced } from "@/lib/hooks";
import { useCategoryOptions, useSupplierOptions } from "@/lib/lookups";
import { can } from "@/lib/roles";
import { useAuth } from "@/components/auth/AuthProvider";
import type { Product } from "@/lib/types";
import { SearchField } from "@/components/ui/Controls";
import { Alert, EmptyState, Loading } from "@/components/ui/Feedback";
import { IconChevronRight, IconPlus } from "@/components/ui/Icons";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { StockBadge } from "@/components/ui/TransactionBadge";
import { ProductForm } from "./ProductForm";
import { ProductHistory } from "./ProductHistory";

const PAGE_SIZE = 15;

export function ProductsView() {
  const { user } = useAuth();
  const canEdit = can.editProducts(user);
  // Staff open a product's stock history; managers open the editor.
  const open = (p: Product) => (canEdit ? setEditing(p) : setHistory(p));
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [active, setActive] = useState("true");
  const [sort, setSort] = useState("name");
  const [page, setPage] = useState(1);
  const search = useDebounced(q);

  const [editing, setEditing] = useState<Product | null | undefined>(undefined); // undefined = closed, null = new
  const [history, setHistory] = useState<Product | null>(null);
  const [notice, setNotice] = useState<{ tone: "green" | "red"; text: string } | null>(null);

  const categories = useCategoryOptions();
  const suppliers = useSupplierOptions();
  const { data, error, loading, reload } = useApi(
    () =>
      api.products.list({
        q: search,
        category_id: categoryId ? Number(categoryId) : undefined,
        supplier_id: supplierId ? Number(supplierId) : undefined,
        is_active: active === "" ? undefined : active === "true",
        sort,
        page,
        page_size: PAGE_SIZE,
      }),
    [search, categoryId, supplierId, active, sort, page],
  );

  // Any filter change goes back to page 1.
  const filter =
    <T,>(setter: (v: T) => void) =>
    (v: T) => {
      setter(v);
      setPage(1);
    };

  async function remove(p: Product) {
    if (!confirm(`Delete product ${p.sku}? This cannot be undone.`)) return;
    try {
      await api.products.remove(p.id);
      setNotice({ tone: "green", text: `Deleted ${p.sku}.` });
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
        title="Products"
        description="Catalogue, pricing, reorder levels and current stock."
        actions={
          canEdit && (
            <button className="btn btn-primary" onClick={() => setEditing(null)}>
              <IconPlus size={18} strokeWidth={2.4} /> New product
            </button>
          )
        }
      />

      {notice && (
        <div className="mb-3">
          <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>
            {notice.text}
          </Alert>
        </div>
      )}

      <div className="mb-3 space-y-2">
        <SearchField value={q} onChange={filter(setQ)} placeholder="Search SKU or name" />
      </div>

      <div className="card overflow-hidden">
        <div className="grid grid-cols-2 gap-2 hairline-b p-3 lg:grid-cols-4">
          <select className="input" value={categoryId} onChange={(e) => filter(setCategoryId)(e.target.value)} aria-label="Category">
            <option value="">All categories</option>
            {categories.data?.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select className="input" value={supplierId} onChange={(e) => filter(setSupplierId)(e.target.value)} aria-label="Supplier">
            <option value="">All suppliers</option>
            {suppliers.data?.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select className="input" value={active} onChange={(e) => filter(setActive)(e.target.value)} aria-label="Status">
            <option value="true">Active products</option>
            <option value="false">Inactive products</option>
            <option value="">All products</option>
          </select>
          <div className="flex gap-2">
            <select className="input" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
              <option value="name">Name A–Z</option>
              <option value="-name">Name Z–A</option>
              <option value="sku">SKU</option>
              <option value="quantity">Qty ↑</option>
              <option value="-quantity">Qty ↓</option>
              <option value="-price">Price ↓</option>
              <option value="-updated">Recently updated</option>
            </select>
          </div>
        </div>

        {error ? (
          <div className="p-3"><Alert>{error.message}</Alert></div>
        ) : !data ? (
          <Loading />
        ) : data.items.length === 0 ? (
          <EmptyState title="No products match these filters" />
        ) : (
          <>
          {/* iPhone: list rows */}
          <ul className={`md:hidden ${loading ? "opacity-60" : ""}`}>
            {data.items.map((p, i) => (
              <li key={p.id} className="pl-3">
                <div className={`flex items-center gap-2 py-2 pr-3 ${i ? "hairline-t" : ""}`}>
                  <div className="min-w-0 flex-1">
                    <button className="block w-full cursor-pointer text-left" onClick={() => open(p)}>
                      <p className={`truncate font-medium ${p.is_active ? "" : "text-label-3"}`}>{p.name}</p>
                      <p className="truncate text-[13px] text-label-2">
                        <span className="font-mono">{p.sku}</span> · {formatMoney(p.unit_price)}
                        {p.category_name && <> · {p.category_name}</>}
                      </p>
                    </button>
                    <div className="mt-1 flex items-center gap-2">
                      <StockBadge qty={p.quantity_on_hand} reorder={p.reorder_level} />
                      <button className="cursor-pointer text-[13px] text-tint" onClick={() => setHistory(p)}>History</button>
                      {canEdit && <button className="cursor-pointer text-[13px] text-ios-red" onClick={() => remove(p)}>Delete</button>}
                    </div>
                  </div>
                  <button className="flex cursor-pointer items-center gap-2 text-right" onClick={() => open(p)} aria-label={canEdit ? `Edit ${p.name}` : `Stock history for ${p.name}`}>
                    <span>
                      <span className="block text-[17px] font-semibold tabular-nums">{p.quantity_on_hand}</span>
                      <span className="block text-[12px] text-label-2">{p.unit}</span>
                    </span>
                    <IconChevronRight size={16} strokeWidth={2.4} className="text-label-3" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {/* iPad / desktop: table */}
          <div className={`hidden overflow-x-auto md:block ${loading ? "opacity-60" : ""}`}>
            <table className="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Supplier</th>
                  <th className="text-right">Price</th>
                  <th className="text-right">On hand</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((p) => (
                  <tr key={p.id} className={p.is_active ? "" : "text-label-3"}>
                    <td className="font-mono text-xs whitespace-nowrap">{p.sku}</td>
                    <td className="font-medium">
                      {p.name}
                      {!p.is_active && <span className="ml-2 text-xs font-normal">(inactive)</span>}
                    </td>
                    <td>{p.category_name ?? "—"}</td>
                    <td>{p.supplier_name ?? "—"}</td>
                    <td className="text-right tabular-nums">{formatMoney(p.unit_price)}</td>
                    <td className="text-right tabular-nums">
                      <span className="font-semibold">{p.quantity_on_hand}</span>{" "}
                      <span className="text-xs text-label-2">{p.unit}</span>
                      <span className="block text-xs text-label-3">reorder {p.reorder_level}</span>
                    </td>
                    <td><StockBadge qty={p.quantity_on_hand} reorder={p.reorder_level} /></td>
                    <td className="whitespace-nowrap text-right">
                      <button className="btn btn-ghost btn-sm" onClick={() => setHistory(p)}>History</button>
                      {canEdit && (
                        <>
                          <button className="btn btn-ghost btn-sm" onClick={() => setEditing(p)}>Edit</button>
                          <button className="btn btn-destructive btn-sm" onClick={() => remove(p)}>Delete</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
        {data && data.total > 0 && (
          <Pagination page={data.page} pageSize={data.page_size} total={data.total} onChange={setPage} />
        )}
      </div>

      <Modal
        open={editing !== undefined}
        title={editing ? `Edit ${editing.sku}` : "New product"}
        onClose={() => setEditing(undefined)}
        size="lg"
      >
        {editing !== undefined && (
          <ProductForm
            key={editing?.id ?? "new"}
            product={editing}
            categories={categories.data ?? []}
            suppliers={suppliers.data ?? []}
            onCancel={() => setEditing(undefined)}
            onSaved={(p) => {
              setEditing(undefined);
              setNotice({ tone: "green", text: `Saved ${p.sku}.` });
              reload();
            }}
          />
        )}
      </Modal>

      <Modal open={!!history} title={history ? `Stock history · ${history.sku} ${history.name}` : ""} onClose={() => setHistory(null)} size="xl">
        {history && <ProductHistory product={history} />}
      </Modal>
    </>
  );
}
