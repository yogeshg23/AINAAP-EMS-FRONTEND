"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Avatar } from "@/components/atoms/Avatar";
import { Button } from "@/components/atoms/Button";
import { ApiError, hrmsApi } from "@/lib/hrms-api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DEFAULT_LEAVE_QUOTAS,
  isLeaveType,
  LeaveType,
  type EmployeeLeaveBalanceReport,
  type LeavePolicy,
} from "@/lib/types/leave";

function availabilityPillTone(available: number, allocated: number): string {
  if (allocated <= 0) return "bg-slate-100 text-slate-600";
  const ratio = available / allocated;
  if (ratio <= 0.15) return "bg-rose-50 text-rose-700";
  if (ratio <= 0.4) return "bg-amber-50 text-amber-800";
  return "bg-emerald-50 text-emerald-700";
}

export function TeamLeaveBalancesPanel({
  year,
  readOnly,
}: {
  year: number;
  readOnly: boolean;
}) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [editingPolicy, setEditingPolicy] = useState<LeavePolicy | null>(null);
  const [policyQuota, setPolicyQuota] = useState("");
  const [policyDescription, setPolicyDescription] = useState("");
  const [policyActive, setPolicyActive] = useState(true);

  const [adjustingEmployee, setAdjustingEmployee] = useState<EmployeeLeaveBalanceReport | null>(null);
  const [adjustType, setAdjustType] = useState<LeaveType>(LeaveType.ANNUAL);
  const [adjustDays, setAdjustDays] = useState("0");
  const [adjustNote, setAdjustNote] = useState("");

  const teamBalances = useQuery({
    queryKey: ["leave-balances", "team", year],
    queryFn: () => hrmsApi.teamLeaveBalances(year),
  });

  const refreshAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ["leave-balances"] });
    await queryClient.invalidateQueries({ queryKey: ["leave-policies"] });
  };

  const updatePolicy = useMutation({
    mutationFn: ({
      leaveType,
      annualQuota,
      description,
      isActive,
    }: {
      leaveType: LeaveType;
      annualQuota: number;
      description: string;
      isActive: boolean;
    }) => hrmsApi.updateLeavePolicy(leaveType, { annualQuota, description, isActive }),
    onSuccess: async () => {
      setEditingPolicy(null);
      await refreshAll();
    },
  });

  const toggleSandwich = useMutation({
    mutationFn: (enabled: boolean) => hrmsApi.updateSandwichPolicy(enabled),
    onSuccess: async () => {
      await refreshAll();
      await queryClient.invalidateQueries({ queryKey: ["company-settings"] });
    },
  });

  const adjustBalance = useMutation({
    mutationFn: ({
      uid,
      leaveType,
      adjustmentDays,
      note,
    }: {
      uid: string;
      leaveType: LeaveType;
      adjustmentDays: number;
      note?: string;
    }) =>
      hrmsApi.adjustEmployeeLeaveBalance(uid, {
        year,
        leaveType,
        adjustmentDays,
        ...(note ? { note } : {}),
      }),
    onSuccess: async () => {
      setAdjustingEmployee(null);
      await refreshAll();
    },
  });

  function startPolicyEdit(policy: LeavePolicy) {
    setEditingPolicy(policy);
    setPolicyQuota(String(policy.annualQuota));
    setPolicyDescription(policy.description);
    setPolicyActive(policy.isActive);
    updatePolicy.reset();
  }

  function submitPolicyEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingPolicy) return;
    const quota = Number(policyQuota);
    if (!Number.isInteger(quota) || quota < 0) return;
    updatePolicy.mutate({
      leaveType: editingPolicy.leaveType,
      annualQuota: quota,
      description: policyDescription,
      isActive: policyActive,
    });
  }

  function startAdjust(report: EmployeeLeaveBalanceReport) {
    setAdjustingEmployee(report);
    const defaultItem = report.balances[0];
    setAdjustType(defaultItem?.leaveType ?? LeaveType.ANNUAL);
    setAdjustDays(String(defaultItem?.adjustmentDays ?? 0));
    setAdjustNote(defaultItem?.adjustmentNote ?? "");
    adjustBalance.reset();
  }

  function handleAdjustTypeChange(nextType: LeaveType) {
    setAdjustType(nextType);
    const currentItem = adjustingEmployee?.balances.find((item) => item.leaveType === nextType);
    setAdjustDays(String(currentItem?.adjustmentDays ?? 0));
    setAdjustNote(currentItem?.adjustmentNote ?? "");
  }

  function submitAdjust(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!adjustingEmployee?.employee.uid) return;
    const days = Number(adjustDays);
    if (!Number.isFinite(days) || Math.round(days * 2) !== days * 2) return;
    const trimmedNote = adjustNote.trim();
    adjustBalance.mutate({
      uid: adjustingEmployee.employee.uid,
      leaveType: adjustType,
      adjustmentDays: days,
      ...(trimmedNote ? { note: trimmedNote } : {}),
    });
  }

  const policies = teamBalances.data?.policies ?? [];
  const sandwichPolicy = teamBalances.data?.sandwichPolicy;
  const employees = teamBalances.data?.employees ?? [];
  const query = search.trim().toLowerCase();
  const filteredEmployees = employees.filter((report) => {
    if (!query) return true;
    return (
      report.employee.name.toLowerCase().includes(query) ||
      (report.employee.email?.toLowerCase().includes(query) ?? false) ||
      (report.employee.employeeCode?.toLowerCase().includes(query) ?? false)
    );
  });

  const activeAdjustCategory = adjustingEmployee?.balances.find((item) => item.leaveType === adjustType);
  const numericAdjustDays = Number(adjustDays);
  const previewNewAllocated =
    activeAdjustCategory && Number.isFinite(numericAdjustDays)
      ? Math.max(0, Math.round((activeAdjustCategory.baseQuotaDays + numericAdjustDays) * 2) / 2)
      : null;

  return (
    <div className="mt-7 space-y-6">
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Company leave policies</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Standard annual quotas restored automatically every January 1.
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            {policies.filter((p) => p.isActive).length} active policies
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {policies.map((policy) => (
            <article
              key={policy.leaveType}
              className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                policy.isActive ? "border-slate-200 bg-white" : "border-slate-100 bg-slate-50/70 opacity-75"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">{policy.label}</p>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => startPolicyEdit(policy)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
                    >
                      Edit
                    </button>
                  )}
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-emerald-700">
                  {policy.annualQuota}{" "}
                  <span className="text-xs font-medium text-slate-500">days / yr</span>
                </p>
                <p className="mt-2 text-xs leading-5 text-slate-500">{policy.description}</p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span className={policy.isActive ? "font-medium text-emerald-700" : "text-slate-400"}>
                  {policy.isActive ? "● Active" : "○ Paused"}
                </span>
              </div>
            </article>
          ))}
        </div>

        {sandwichPolicy && (
          <div className="mt-4 flex flex-col justify-between gap-4 rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-slate-900">Sandwich leave policy</p>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    sandwichPolicy.enabled
                      ? "bg-amber-100 text-amber-900"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {sandwichPolicy.enabled ? "Enabled" : "Disabled"}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                When enabled, weekly off days ({sandwichPolicy.weeklyOffDay}) sandwiched inside a leave range or between adjacent leave requests are counted toward total leave days.
              </p>
            </div>
            {!readOnly && (
              <button
                type="button"
                role="switch"
                aria-checked={sandwichPolicy.enabled}
                aria-label="Toggle sandwich leave policy"
                disabled={toggleSandwich.isPending}
                onClick={() => toggleSandwich.mutate(!sandwichPolicy.enabled)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:opacity-50 ${
                  sandwichPolicy.enabled ? "bg-emerald-700" : "bg-slate-300"
                }`}
              >
                <span
                  className={`inline-block size-4 transform rounded-full bg-white shadow transition-transform ${
                    sandwichPolicy.enabled ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            )}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">Team leave balances ({year})</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Monitor remaining leave across active employees and apply carry-forward adjustments.
            </p>
          </div>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search employee…"
            className="min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10 sm:w-64"
          />
        </div>

        {teamBalances.isLoading ? (
          <p className="p-6 text-sm text-slate-500">Loading team leave balances…</p>
        ) : teamBalances.isError ? (
          <p role="alert" className="p-6 text-sm text-rose-600">Unable to load team leave balances.</p>
        ) : !filteredEmployees.length ? (
          <p className="p-6 text-sm text-slate-500">No matching employees found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-4 py-3">Annual</th>
                  <th className="px-4 py-3">Sick</th>
                  <th className="px-4 py-3">Special / Unpaid</th>
                  <th className="px-4 py-3">Total avail.</th>
                  {!readOnly && <th className="px-5 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEmployees.map((report) => {
                  const byType = Object.fromEntries(
                    report.balances.map((item) => [item.leaveType, item]),
                  );
                  return (
                    <tr key={report.employee.uid ?? report.employee.email} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <Avatar name={report.employee.name} className="size-9 text-xs" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900">{report.employee.name}</p>
                            <p className="truncate text-xs text-slate-500">
                              {report.employee.employeeCode ? `${report.employee.employeeCode} · ` : ""}
                              {report.employee.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      {[LeaveType.ANNUAL, LeaveType.SICK].map((type) => {
                        const bal = byType[type];
                        return (
                          <td key={type} className="px-4 py-3.5 text-xs">
                            {bal ? (
                              <div>
                                <span
                                  className={`inline-flex rounded-full px-2 py-0.5 font-semibold tabular-nums ${availabilityPillTone(
                                    bal.availableDays,
                                    bal.allocatedDays,
                                  )}`}
                                >
                                  {bal.availableDays} / {bal.allocatedDays}
                                </span>
                                <p className="mt-1 text-[11px] text-slate-400">
                                  {bal.usedDays}d used{bal.pendingDays ? ` · ${bal.pendingDays}d pend` : ""}
                                </p>
                              </div>
                            ) : (
                              "—"
                            )}
                          </td>
                        );
                      })}
                      <td className="px-4 py-3.5 text-xs">
                        {(() => {
                          const activeSpecial = [LeaveType.MOURNING, LeaveType.PATERNAL, LeaveType.UNPAID]
                            .map((t) => byType[t])
                            .filter((b): b is NonNullable<typeof b> =>
                              Boolean(b && (b.usedDays > 0 || b.pendingDays > 0 || b.adjustmentDays !== 0)),
                            );
                          if (!activeSpecial.length) {
                            return <span className="text-slate-400">—</span>;
                          }
                          return (
                            <div className="flex flex-wrap gap-1">
                              {activeSpecial.map((b) => (
                                <span
                                  key={b.leaveType}
                                  className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                                >
                                  {b.label.replace(" Leave", "")}: {b.availableDays}/{b.allocatedDays}
                                </span>
                              ))}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-4 py-3.5 font-semibold tabular-nums text-emerald-700">
                        {report.summary.totalAvailableDays}d
                      </td>
                      {!readOnly && (
                        <td className="px-5 py-3.5 text-right">
                          <Button
                            type="button"
                            variant="secondary"
                            className="min-h-8 px-3 text-xs"
                            onClick={() => startAdjust(report)}
                          >
                            Adjust
                          </Button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editingPolicy && !readOnly && (
        <div
          className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setEditingPolicy(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="policy-modal-title"
            className="my-auto w-full max-w-lg rounded-3xl border border-white/70 bg-white p-6 shadow-2xl shadow-slate-950/20 sm:p-7"
          >
            <header className="flex items-start justify-between gap-4">
              <div>
                <span className="text-xs font-semibold tracking-[0.16em] text-emerald-700">LEAVE POLICY</span>
                <h3 id="policy-modal-title" className="mt-2 text-xl font-semibold text-slate-950">
                  Edit {editingPolicy.label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingPolicy(null)}
                aria-label="Close policy editor"
                className="grid size-9 place-items-center rounded-full text-xl text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </header>

            <form className="mt-5 space-y-4" onSubmit={submitPolicyEdit}>
              <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                Annual quota (days per year)
                <input
                  type="number"
                  min={0}
                  max={365}
                  required
                  value={policyQuota}
                  onChange={(event) => setPolicyQuota(event.target.value)}
                  className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
                />
              </label>
              <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                Description
                <textarea
                  rows={3}
                  maxLength={500}
                  value={policyDescription}
                  onChange={(event) => setPolicyDescription(event.target.value)}
                  className="resize-y rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={policyActive}
                  onChange={(event) => setPolicyActive(event.target.checked)}
                  className="size-4 accent-emerald-700"
                />
                <span>
                  <span className="block font-medium">Policy active</span>
                  <span className="text-xs text-slate-500">Employees can submit requests under this leave type.</span>
                </span>
              </label>

              {updatePolicy.error && (
                <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
                  {updatePolicy.error instanceof ApiError ? updatePolicy.error.message : "Unable to update policy."}
                </p>
              )}

              <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <Button type="button" variant="secondary" onClick={() => setEditingPolicy(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={updatePolicy.isPending}>
                  {updatePolicy.isPending ? "Saving…" : "Save policy"}
                </Button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {adjustingEmployee && !readOnly && (
        <div
          className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setAdjustingEmployee(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="adjust-modal-title"
            className="my-auto w-full max-w-lg rounded-3xl border border-white/70 bg-white p-6 shadow-2xl shadow-slate-950/20 sm:p-7"
          >
            <header className="flex items-start justify-between gap-4">
              <div>
                <span className="text-xs font-semibold tracking-[0.16em] text-emerald-700">
                  BALANCE ADJUSTMENT ({year})
                </span>
                <h3 id="adjust-modal-title" className="mt-2 text-xl font-semibold text-slate-950">
                  {adjustingEmployee.employee.name}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Add carry-forward or bonus days (supports 0.5-day increments).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustingEmployee(null)}
                aria-label="Close adjustment modal"
                className="grid size-9 place-items-center rounded-full text-xl text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </header>

            <form className="mt-5 space-y-4" onSubmit={submitAdjust}>
              <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                Leave type
                <select
                  value={adjustType}
                  onChange={(event) => {
                    if (isLeaveType(event.target.value)) handleAdjustTypeChange(event.target.value);
                  }}
                  className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                >
                  {Object.values(LeaveType).map((type) => (
                    <option key={type} value={type}>
                      {DEFAULT_LEAVE_QUOTAS[type].label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                Adjustment days
                <input
                  type="number"
                  step="0.5"
                  min={-365}
                  max={365}
                  required
                  value={adjustDays}
                  onChange={(event) => setAdjustDays(event.target.value)}
                  className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
                />
              </label>

              {activeAdjustCategory && previewNewAllocated !== null && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-600">
                  <span>
                    Base: <strong className="text-slate-900">{activeAdjustCategory.baseQuotaDays}d</strong> · Used:{" "}
                    <strong className="text-slate-900">{activeAdjustCategory.usedDays}d</strong>
                  </span>
                  <span>
                    New allocation: <strong className="text-emerald-700">{previewNewAllocated}d</strong>
                  </span>
                </div>
              )}

              <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                Note (optional)
                <input
                  type="text"
                  maxLength={500}
                  value={adjustNote}
                  onChange={(event) => setAdjustNote(event.target.value)}
                  placeholder="e.g. Carry-forward from previous year"
                  className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
                />
              </label>

              {adjustBalance.error && (
                <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
                  {adjustBalance.error instanceof ApiError ? adjustBalance.error.message : "Unable to adjust balance."}
                </p>
              )}

              <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <Button type="button" variant="secondary" onClick={() => setAdjustingEmployee(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={adjustBalance.isPending}>
                  {adjustBalance.isPending ? "Saving…" : "Save adjustment"}
                </Button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
