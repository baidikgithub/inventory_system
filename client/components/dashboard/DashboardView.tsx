"use client";

import Link from "next/link";
import { useAuth } from "@/components/auth/AuthProvider";
import { can } from "@/lib/roles";
import type { ReactNode } from "react";
import { api } from "@/lib/api";
import { formatDateTime, formatMoney, formatNumber, formatSigned } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { IconTile } from "@/components/ui/Controls";
import { Alert, EmptyState, Loading } from "@/components/ui/Feedback";
import { TxnIcon } from "@/components/ui/TransactionBadge";
import {
  IconBox,
  IconChevronRight,
  IconDoc,
  IconRupee,
  IconWarning,
} from "@/components/ui/Icons";

function Widget({
  icon,
  color,
  label,
  value,
  hint,
  href,
}: {
  icon: ReactNode;
  color: string;
  label: string;
  value: string;
  hint?: string;
  /** Omit to show the tile without a link (e.g. a page this user cannot open). */
  href?: string;
}) {
  const body = (
    <>
      <div className="flex items-center justify-between">
        <IconTile color={color} size={32}>{icon}</IconTile>
        {href && <IconChevronRight size={16} strokeWidth={2.4} className="text-label-3" />}
      </div>
      <p className="mt-2 text-[28px] leading-8 font-bold tracking-tight tabular-nums">{value}</p>
      <p className="mt-0.5 text-[13px] font-semibold text-label-2">{label}</p>
      {hint && <p className="text-[12px] text-label-3">{hint}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="card block p-3 transition active:scale-[0.98]">{body}</Link>
  ) : (
    <div className="card p-3">{body}</div>
  );
}

const txnLabel = { RECEIPT: "Received", ISSUE: "Issued", ADJUSTMENT: "Adjusted" } as const;

export function DashboardView() {
  const { user } = useAuth();
  const manager = can.managePurchaseOrders(user);
  const { data, error, loading, reload } = useApi(() => api.dashboard(), []);

  if (error)
    return (
      <Alert title="Couldn't load the dashboard">
        {error.message}{" "}
        <button className="font-semibold text-tint" onClick={reload}>
          Try again
        </button>
      </Alert>
    );
  if (!data) return <Loading />;

  return (
    <div className={`space-y-4 transition-opacity ${loading ? "opacity-70" : ""}`}>
      {data.low_stock_count > 0 && (
        <Alert tone="amber" title={`${data.low_stock_count} product${data.low_stock_count === 1 ? "" : "s"} need reordering`}>
          {data.out_of_stock_count > 0 && <>{data.out_of_stock_count} out of stock. </>}
          {manager ? (
            <Link href="/purchase-orders" className="font-semibold text-tint">
              Create purchase order
            </Link>
          ) : (
            <>Let a manager know so they can reorder.</>
          )}
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Widget href="/products" icon={<IconBox size={18} />} color="bg-ios-orange" label="Active products" value={formatNumber(data.active_products)} hint={`${data.total_products} in catalogue`} />
        <Widget href="/products" icon={<IconRupee size={18} />} color="bg-ios-green" label="Stock value" value={formatMoney(data.total_stock_value).replace(/\.00$/, "")} hint={`${formatNumber(data.total_stock_units)} units on hand`} />
        <Widget href="/products" icon={<IconWarning size={18} />} color={data.low_stock_count ? "bg-ios-red" : "bg-ios-gray"} label="Low stock" value={formatNumber(data.low_stock_count)} hint={`${data.out_of_stock_count} out of stock`} />
        <Widget href={manager ? "/purchase-orders" : undefined} icon={<IconDoc size={18} />} color="bg-ios-indigo" label="Open orders" value={formatNumber(data.open_purchase_orders)} hint={`${data.total_suppliers} active suppliers`} />
      </div>

      <div className="grid gap-7 lg:grid-cols-2">
        <section>
          <div className="flex items-baseline justify-between px-3">
            <h3 className="section-title px-0">Low-stock alerts</h3>
            <Link href="/products" className="text-[15px] text-tint">See all</Link>
          </div>
          <div className="card">
            {data.low_stock_items.length === 0 ? (
              <EmptyState title="All stock levels are healthy" />
            ) : (
              <ul>
                {data.low_stock_items.map((item, i) => {
                  const pct = item.reorder_level ? Math.min(100, (item.quantity_on_hand / item.reorder_level) * 100) : 0;
                  const out = item.quantity_on_hand === 0;
                  return (
                    <li key={item.id} className="pl-3">
                      <div className={`py-2 pr-3 ${i ? "hairline-t" : ""}`}>
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-medium">{item.name}</p>
                            <p className="truncate text-[13px] text-label-2">
                              {item.sku}
                              {item.supplier_name && <> · {item.supplier_name}</>}
                            </p>
                          </div>
                          <p className={`shrink-0 text-[15px] font-semibold tabular-nums ${out ? "text-ios-red" : "text-ios-orange"}`}>
                            {item.quantity_on_hand}
                            <span className="font-normal text-label-2"> / {item.reorder_level} {item.unit}</span>
                          </p>
                        </div>
                        <div className="mt-2 h-1 overflow-hidden rounded-full bg-fill">
                          <div className={`h-full rounded-full ${out ? "bg-ios-red" : "bg-ios-orange"}`} style={{ width: `${Math.max(pct, 3)}%` }} />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <section>
          <div className="flex items-baseline justify-between px-3">
            <h3 className="section-title px-0">Recent activity</h3>
            <Link href="/transactions" className="text-[15px] text-tint">History</Link>
          </div>
          <div className="card">
            {data.recent_transactions.length === 0 ? (
              <EmptyState title="No stock movements yet" />
            ) : (
              <ul>
                {data.recent_transactions.map((t, i) => (
                  <li key={t.id} className="flex items-center gap-2 pl-3">
                    <TxnIcon type={t.type} />
                    <div className={`flex min-w-0 flex-1 items-center justify-between gap-2 py-2 pr-3 ${i ? "hairline-t" : ""}`}>
                      <div className="min-w-0">
                        <p className="truncate font-medium">{t.product_name}</p>
                        <p className="truncate text-[13px] text-label-2">
                          {txnLabel[t.type]} · {formatDateTime(t.created_at)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className={`font-semibold tabular-nums ${t.quantity < 0 ? "text-ios-red" : "text-ios-green"}`}>{formatSigned(t.quantity)}</p>
                        <p className="text-[12px] text-label-2 tabular-nums">bal. {t.balance_after}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
