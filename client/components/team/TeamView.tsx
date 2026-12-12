"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { ROLE_LABEL } from "@/lib/roles";
import type { User, UserRole, UserUpdate } from "@/lib/types";
import { useAuth } from "@/components/auth/AuthProvider";
import { RoleBadge } from "@/components/auth/AccountCard";
import { Segmented } from "@/components/ui/Controls";
import { Alert, EmptyState, Loading } from "@/components/ui/Feedback";
import { IconPersonPlus } from "@/components/ui/Icons";
import { PageHeader } from "@/components/ui/PageHeader";

function Avatar({ name, muted }: { name: string; muted?: boolean }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  return (
    <span
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[15px] font-semibold text-white ${
        muted ? "bg-ios-gray" : "bg-gradient-to-b from-[#7d7aff] to-ios-indigo"
      }`}
    >
      {initials || "?"}
    </span>
  );
}

/** Manager-only: approve sign-ups, choose roles, deactivate accounts. */
export function TeamView() {
  const { user: me } = useAuth();
  const { data, error, reload } = useApi(() => api.users.list(), []);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ tone: "green" | "red"; text: string } | null>(null);

  async function change(u: User, body: UserUpdate, done: string) {
    setBusyId(u.id);
    try {
      await api.users.update(u.id, body);
      setNotice({ tone: "green", text: done });
      reload();
    } catch (e) {
      setNotice({ tone: "red", text: e instanceof ApiError ? e.message : String(e) });
    } finally {
      setBusyId(null);
    }
  }

  // Inactive accounts are new sign-ups awaiting approval, or people whose access was removed.
  const waiting = data?.filter((u) => !u.is_active) ?? [];
  const members = data?.filter((u) => u.is_active) ?? [];
  const managers = members.filter((u) => u.role === "MANAGER").length;

  return (
    <>
      <PageHeader title="Team" description="Approve new sign-ups, choose who is a manager, and remove access." />
      {notice && (
        <div className="mb-3">
          <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Alert>
        </div>
      )}

      {error ? (
        <Alert>{error.message}</Alert>
      ) : !data ? (
        <Loading />
      ) : (
        <div className="space-y-5">
          <section>
            <h3 className="section-title">Waiting for access · {waiting.length}</h3>
            {waiting.length === 0 ? (
              <div className="card">
                <EmptyState title="No requests">
                  New people sign up on the sign-in screen and appear here for you to approve.
                </EmptyState>
              </div>
            ) : (
              <ul className="card">
                {waiting.map((u, i) => (
                  <li key={u.id} className={`flex flex-wrap items-center gap-3 px-3 py-2.5 ${i ? "hairline-t" : ""}`}>
                    <Avatar name={u.name} muted />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{u.name}</p>
                      <p className="truncate text-[13px] text-label-2">{u.email} · signed up {formatDate(u.created_at)}</p>
                    </div>
                    <div className="flex gap-2">
                      <button className="btn btn-secondary btn-sm" disabled={busyId === u.id} onClick={() => change(u, { is_active: true, role: "MANAGER" }, `${u.name} can now sign in as a manager.`)}>
                        Approve as Manager
                      </button>
                      <button className="btn btn-primary btn-sm" disabled={busyId === u.id} onClick={() => change(u, { is_active: true, role: "STAFF" }, `${u.name} can now sign in as staff.`)}>
                        <IconPersonPlus size={15} /> Approve
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h3 className="section-title">Members · {members.length}</h3>
            <ul className="card">
              {members.map((u, i) => {
                const self = u.id === me?.id;
                return (
                  <li key={u.id} className={`flex flex-wrap items-center gap-3 px-3 py-2.5 ${i ? "hairline-t" : ""}`}>
                    <Avatar name={u.name} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 font-medium">
                        <span className="truncate">{u.name}</span>
                        {self && <span className="text-[13px] font-normal text-label-2">(you)</span>}
                      </p>
                      <p className="truncate text-[13px] text-label-2">{u.email}</p>
                    </div>
                    {self ? (
                      <span className="flex items-center gap-2 text-[13px] text-label-2">
                        <RoleBadge role={u.role} /> You can&apos;t change your own access
                      </span>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Segmented<UserRole>
                          label={`Role for ${u.name}`}
                          className="w-44"
                          value={u.role}
                          onChange={(role) => role !== u.role && change(u, { role }, `${u.name} is now ${ROLE_LABEL[role].toLowerCase()}.`)}
                          options={[
                            { value: "MANAGER", label: "Manager" },
                            { value: "STAFF", label: "Staff" },
                          ]}
                        />
                        <button
                          className="btn btn-destructive btn-sm"
                          disabled={busyId === u.id}
                          onClick={() => confirm(`Remove ${u.name}'s access? They will be signed out.`) && change(u, { is_active: false }, `${u.name} no longer has access.`)}
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="mt-1.5 px-3 text-[13px] text-label-2">
              {managers} manager{managers === 1 ? "" : "s"}. Managers can use every page; staff can view products, receive and issue stock, and see history.
            </p>
          </section>
        </div>
      )}
    </>
  );
}
