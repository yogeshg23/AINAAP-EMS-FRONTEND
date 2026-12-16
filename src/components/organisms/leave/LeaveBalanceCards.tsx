"use client";

import { useState } from "react";
import {
  DEFAULT_LEAVE_QUOTAS,
  LeaveType,
  type EmployeeLeaveBalanceReport,
  type LeaveBalanceItem,
} from "@/lib/types/leave";

const CORE_LEAVE_TYPES = new Set<LeaveType>([LeaveType.ANNUAL, LeaveType.SICK]);

const LEAVE_TONES: Record<
  LeaveType,
  { badge: string; stroke: string; bar: string; icon: string; hoverBorder: string }
> = {
  [LeaveType.ANNUAL]: {
    badge: "bg-emerald-50 text-emerald-800",
    stroke: "stroke-emerald-600",
    bar: "bg-emerald-600",
    icon: "☀",
    hoverBorder: "hover:border-emerald-300",
  },
  [LeaveType.SICK]: {
    badge: "bg-sky-50 text-sky-800",
    stroke: "stroke-sky-600",
    bar: "bg-sky-600",
    icon: "✚",
    hoverBorder: "hover:border-sky-300",
  },
  [LeaveType.MOURNING]: {
    badge: "bg-slate-100 text-slate-800",
    stroke: "stroke-slate-700",
    bar: "bg-slate-700",
    icon: "☾",
    hoverBorder: "hover:border-slate-300",
  },
  [LeaveType.PATERNAL]: {
    badge: "bg-violet-50 text-violet-800",
    stroke: "stroke-violet-600",
    bar: "bg-violet-600",
    icon: "✦",
    hoverBorder: "hover:border-violet-300",
  },
  [LeaveType.UNPAID]: {
    badge: "bg-amber-50 text-amber-800",
    stroke: "stroke-amber-600",
    bar: "bg-amber-600",
    icon: "◷",
    hoverBorder: "hover:border-amber-300",
  },
};

function buildFallbackBalances(): LeaveBalanceItem[] {
  return Object.values(LeaveType).map((leaveType) => {
    const defaults = DEFAULT_LEAVE_QUOTAS[leaveType];
    return {
      leaveType,
      label: defaults.label,
      description: defaults.description,
      isActive: true,
      baseQuotaDays: defaults.days,
      adjustmentDays: 0,
      allocatedDays: defaults.days,
      usedDays: 0,
      pendingDays: 0,
      remainingDays: defaults.days,
      availableDays: defaults.days,
      adjustmentNote: null,
    };
  });
}

function RadialGauge({
  available,
  allocated,
  strokeClass,
  isLoading,
}: {
  available: number;
  allocated: number;
  strokeClass: string;
  isLoading: boolean;
}) {
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const ratio = allocated > 0 ? Math.max(0, Math.min(1, available / allocated)) : 0;
  const offset = circumference * (1 - ratio);

  return (
    <div className="relative grid size-14 shrink-0 place-items-center" aria-hidden="true">
      <svg className="size-14 -rotate-90" viewBox="0 0 56 56">
        <circle cx="28" cy="28" r={radius} fill="none" strokeWidth="5" className="stroke-slate-100" />
        {!isLoading && ratio > 0 && (
          <circle
            cx="28"
            cy="28"
            r={radius}
            fill="none"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className={`${strokeClass} transition-[stroke-dashoffset] duration-500`}
          />
        )}
      </svg>
      <span className="absolute text-xs font-bold tabular-nums text-slate-800">
        {isLoading ? "…" : `${Math.round(ratio * 100)}%`}
      </span>
    </div>
  );
}

export function LeaveBalanceCards({
  report,
  isLoading,
  isError,
  canApply,
  onQuickApply,
}: {
  report?: EmployeeLeaveBalanceReport | undefined;
  isLoading: boolean;
  isError: boolean;
  canApply: boolean;
  onQuickApply?: (leaveType: LeaveType) => void;
}) {
  const [showSpecialPolicies, setShowSpecialPolicies] = useState(false);

  const allBalances = report?.balances ?? buildFallbackBalances();
  const year = report?.year ?? new Date().getFullYear();
  const sandwichPolicy = report?.sandwichPolicy;

  // Show Mourning, Paternal, and Unpaid balance cards only when necessary (used, pending, or adjusted)
  const visibleBalances = allBalances.filter(
    (item) =>
      CORE_LEAVE_TYPES.has(item.leaveType) ||
      item.usedDays > 0 ||
      item.pendingDays > 0 ||
      item.adjustmentDays !== 0,
  );
  const hiddenSpecialPolicies = allBalances.filter(
    (item) =>
      !CORE_LEAVE_TYPES.has(item.leaveType) &&
      item.usedDays === 0 &&
      item.pendingDays === 0 &&
      item.adjustmentDays === 0,
  );

  const visibleSummary = visibleBalances.reduce(
    (acc, item) => ({
      allocated: Math.round((acc.allocated + item.allocatedDays) * 2) / 2,
      used: Math.round((acc.used + item.usedDays) * 2) / 2,
      pending: Math.round((acc.pending + item.pendingDays) * 2) / 2,
      available: Math.round((acc.available + item.availableDays) * 2) / 2,
    }),
    { allocated: 0, used: 0, pending: 0, available: 0 },
  );

  return (
    <section aria-label="Leave balances" className="mt-7 space-y-4">
      <div className="rounded-3xl bg-[#102c28] p-6 text-white shadow-sm sm:p-7">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold tracking-[0.16em] text-emerald-300">
                {year} ALLOWANCE
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-100">
                {report?.resetPolicy ?? "Restores every Jan 1"}
              </span>
              {sandwichPolicy && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    sandwichPolicy.enabled
                      ? "bg-amber-400/20 text-amber-200"
                      : "bg-white/10 text-slate-200"
                  }`}
                >
                  Sandwich policy: {sandwichPolicy.enabled ? `On (${sandwichPolicy.weeklyOffDay})` : "Off"}
                </span>
              )}
            </div>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              {isLoading ? "Loading…" : `${visibleSummary.available} days available`}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Balances deduct on approval and reset on Jan 1, {year + 1}. Special leave policies remain available on request.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-sm">
              <p className="text-[11px] font-medium text-emerald-200">Allocated</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {isLoading ? "—" : `${visibleSummary.allocated}d`}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-sm">
              <p className="text-[11px] font-medium text-emerald-200">Approved</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {isLoading ? "—" : `${visibleSummary.used}d`}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-sm">
              <p className="text-[11px] font-medium text-amber-200">Pending</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {isLoading ? "—" : `${visibleSummary.pending}d`}
              </p>
            </div>
          </div>
        </div>
      </div>

      {isError && (
        <p role="alert" className="rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Unable to load live leave balances. Showing default policy quotas.
        </p>
      )}

      <div
        className={`grid gap-4 sm:grid-cols-2 ${
          visibleBalances.length >= 4
            ? "lg:grid-cols-3 xl:grid-cols-5"
            : visibleBalances.length === 3
              ? "lg:grid-cols-3"
              : "lg:grid-cols-2"
        }`}
      >
        {visibleBalances.map((item) => {
          const tone = LEAVE_TONES[item.leaveType] ?? LEAVE_TONES[LeaveType.ANNUAL];
          const denominator = Math.max(1, item.allocatedDays);
          const usedWidth = Math.min(100, (item.usedDays / denominator) * 100);
          const pendingWidth = Math.min(100 - usedWidth, (item.pendingDays / denominator) * 100);

          return (
            <article
              key={item.leaveType}
              className={`group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 transition ${tone.hoverBorder}`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${tone.badge}`}>
                    <span aria-hidden="true">{tone.icon}</span>
                    {item.label}
                  </span>
                  {!item.isActive && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                      Paused
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <p className={`text-3xl font-semibold tracking-tight tabular-nums ${isLoading ? "text-slate-300" : "text-slate-900"}`}>
                        {isLoading ? "…" : item.availableDays}
                      </p>
                      <span className="text-xs font-medium text-slate-400">
                        / {item.allocatedDays}d
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-slate-500">days available</p>
                  </div>
                  <RadialGauge
                    available={item.availableDays}
                    allocated={item.allocatedDays}
                    strokeClass={tone.stroke}
                    isLoading={isLoading}
                  />
                </div>

                <p className="mt-3 line-clamp-2 text-xs leading-5 text-slate-500">{item.description}</p>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  {usedWidth > 0 && (
                    <div
                      className={`${tone.bar} transition-all`}
                      style={{ width: `${usedWidth}%` }}
                      title={`Approved: ${item.usedDays} days`}
                    />
                  )}
                  {pendingWidth > 0 && (
                    <div
                      className="bg-amber-400 transition-all"
                      style={{ width: `${pendingWidth}%` }}
                      title={`Pending: ${item.pendingDays} days`}
                    />
                  )}
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Used <strong className="text-slate-700">{item.usedDays}d</strong></span>
                  <span>Pending <strong className="text-slate-700">{item.pendingDays}d</strong></span>
                  {canApply && item.isActive && onQuickApply && (
                    <button
                      type="button"
                      onClick={() => onQuickApply(item.leaveType)}
                      className="font-semibold text-emerald-700 transition hover:text-emerald-900"
                    >
                      Apply →
                    </button>
                  )}
                </div>

                {item.adjustmentDays !== 0 && (
                  <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
                    Adjusted: {item.adjustmentDays > 0 ? `+${item.adjustmentDays}` : item.adjustmentDays}d
                    {item.adjustmentNote ? ` · ${item.adjustmentNote}` : ""}
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {hiddenSpecialPolicies.length > 0 && (
        <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-800">Other leave policies:</span>
              {hiddenSpecialPolicies.map((policy) => (
                <span
                  key={policy.leaveType}
                  className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700"
                >
                  {policy.label} ({policy.allocatedDays}d)
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowSpecialPolicies((v) => !v)}
              className="text-xs font-semibold text-emerald-700 transition hover:text-emerald-900"
            >
              {showSpecialPolicies ? "Hide policy cards" : "View policy cards"}
            </button>
          </div>

          {showSpecialPolicies && (
            <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
              {hiddenSpecialPolicies.map((policy) => {
                const tone = LEAVE_TONES[policy.leaveType];
                return (
                  <article
                    key={policy.leaveType}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone.badge}`}>
                          <span>{tone.icon}</span> {policy.label}
                        </span>
                        <span className="text-xs font-semibold text-slate-700">
                          {policy.allocatedDays}d / yr
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-5 text-slate-500">{policy.description}</p>
                    </div>
                    {canApply && policy.isActive && onQuickApply && (
                      <div className="mt-3 flex justify-end border-t border-slate-200/70 pt-2.5">
                        <button
                          type="button"
                          onClick={() => onQuickApply(policy.leaveType)}
                          className="text-xs font-semibold text-emerald-700 hover:text-emerald-900"
                        >
                          Request {policy.label} →
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
