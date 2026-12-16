"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Avatar } from "@/components/atoms/Avatar";
import { Button } from "@/components/atoms/Button";
import { ApiError, hrmsApi } from "@/lib/hrms-api";
import { Permission, hasPermission } from "@/lib/permissions";
import type { Employee } from "@/lib/types/employee";
import { LeaveType } from "@/lib/types/leave";
import type { ReportEmployeeRow, ReportsOverview } from "@/lib/types/reports";
import { EmployeeComparisonView } from "./EmployeeComparisonView";
import { EmployeeReportView } from "./EmployeeReportView";

function currentMonthString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(y || 2026, (m || 1) - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function formatHours(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0 && mins === 0) return "0h";
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

function csvCell(value: string | number | null): string {
  const str = value === null ? "" : String(value);
  return `"${str.replaceAll('"', '""')}"`;
}

function downloadCsvReport(report: ReportsOverview) {
  const headers = [
    "Employee Code",
    "Name",
    "Email",
    "Designation",
    "Shift",
    "Present Days",
    "Late Days",
    "Half Days",
    "Worked Hours",
    "Overtime Hours",
    "Late Minutes",
    "Punctuality (%)",
    `Approved Leave (${report.leaveSummary.year})`,
    `Pending Leave (${report.leaveSummary.year})`,
    "Annual Remaining",
    "Sick Remaining",
    "Mourning Remaining",
    "Paternal Remaining",
    "Unpaid Remaining",
  ];

  const rows = report.employeeBreakdown.map((row) => [
    row.employeeCode ?? "",
    row.name,
    row.email,
    row.designation ?? "",
    row.shiftName,
    row.presentDays,
    row.lateDays,
    row.halfDays,
    (row.workedMinutes / 60).toFixed(2),
    (row.overtimeMinutes / 60).toFixed(2),
    row.lateMinutes,
    row.punctualityRate,
    row.approvedLeaveDaysYear,
    row.pendingLeaveDaysYear,
    row.remainingBalances.annual,
    row.remainingBalances.sick,
    row.remainingBalances.mourning,
    row.remainingBalances.paternal,
    row.remainingBalances.unpaid,
  ]);

  const csv = [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `hrms-report-${report.period.month}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const LEAVE_BAR_COLORS: Record<LeaveType, string> = {
  [LeaveType.ANNUAL]: "bg-emerald-600",
  [LeaveType.SICK]: "bg-sky-600",
  [LeaveType.MOURNING]: "bg-slate-700",
  [LeaveType.PATERNAL]: "bg-violet-600",
  [LeaveType.UNPAID]: "bg-amber-600",
};

export function ReportsManagement({ employee }: { employee: Employee }) {
  const canViewAll = hasPermission(employee.roles, Permission.REPORTS_VIEW_ALL);
  const canOrgAccess = canViewAll && !employee.impersonatedBy;
  const [selectedMonth, setSelectedMonth] = useState(() => currentMonthString());
  const [activeTab, setActiveTab] = useState<
    "overview" | "individual" | "compare" | "attendance" | "leave"
  >("overview");
  const [selectedEmployeeUid, setSelectedEmployeeUid] = useState(employee.uid);
  const [search, setSearch] = useState("");

  const selectedYear = Number(selectedMonth.slice(0, 4)) || new Date().getFullYear();

  const reportQuery = useQuery({
    queryKey: ["reports", "overview", employee.uid, selectedMonth, selectedYear],
    queryFn: () => hrmsApi.reportsOverview({ month: selectedMonth, year: selectedYear }),
  });

  const report = reportQuery.data;
  const rows = useMemo<ReportEmployeeRow[]>(() => {
    const all = report?.employeeBreakdown ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (row) =>
        row.name.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        (row.employeeCode?.toLowerCase().includes(q) ?? false) ||
        (row.designation?.toLowerCase().includes(q) ?? false),
    );
  }, [report, search]);

  const maxDailyTotal = useMemo(() => {
    const trend = report?.dailyTrend ?? [];
    return Math.max(
      1,
      ...trend.map((d) => d.present + d.late + d.halfDay + d.onLeave),
    );
  }, [report]);

  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-9 sm:px-8 lg:px-10 lg:py-12">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold tracking-[0.16em] text-emerald-700">
              WORKFORCE ANALYTICS
            </p>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
              {canViewAll && !employee.impersonatedBy ? "Organization report" : "Personal report"}
            </span>
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
            {canViewAll && !employee.impersonatedBy ? "Reports & insights" : "My activity report"}
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Attendance punctuality, worked hours, and annual leave utilization for{" "}
            {report?.period.monthLabel ?? selectedMonth}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex min-h-11 items-center rounded-xl border border-slate-200 bg-white shadow-sm">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
              className="grid size-10 place-items-center rounded-l-xl text-slate-600 transition hover:bg-slate-50"
            >
              ‹
            </button>
            <input
              type="month"
              aria-label="Select report month"
              value={selectedMonth}
              onChange={(event) => {
                if (/^\d{4}-\d{2}$/.test(event.target.value)) {
                  setSelectedMonth(event.target.value);
                }
              }}
              className="bg-transparent px-2 text-xs font-semibold text-slate-900 focus:outline-none"
            />
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
              className="grid size-10 place-items-center rounded-r-xl text-slate-600 transition hover:bg-slate-50"
            >
              ›
            </button>
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setSelectedMonth(currentMonthString())}
          >
            This month
          </Button>
          {report && (
            <Button type="button" onClick={() => downloadCsvReport(report)}>
              ↓ Export CSV
            </Button>
          )}
        </div>
      </div>

      {reportQuery.isError && (
        <p role="alert" className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {reportQuery.error instanceof ApiError
            ? reportQuery.error.message
            : "Unable to load report data."}
        </p>
      )}

      <section aria-label="Report highlights" className="mt-7 space-y-4">
        <div className="rounded-3xl bg-[#102c28] p-6 text-white shadow-sm sm:p-7">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div>
              <span className="text-[11px] font-semibold tracking-[0.16em] text-emerald-300">
                {(report?.period.monthLabel ?? selectedMonth).toUpperCase()} SUMMARY
              </span>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                {reportQuery.isLoading
                  ? "Calculating metrics…"
                  : `${report?.attendanceSummary.punctualityRate ?? 100}% on-time punctuality`}
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                {report
                  ? `${report.headcount} active ${report.headcount === 1 ? "employee" : "employees"} · ${report.attendanceSummary.clockedInDays} clocked-in workdays recorded this month`
                  : "Loading attendance and leave aggregates."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl bg-white/10 px-4 py-3">
                <p className="text-[11px] font-medium text-emerald-200">Worked hours</p>
                <p className="mt-1 text-xl font-semibold tabular-nums">
                  {report ? formatHours(report.attendanceSummary.totalWorkedMinutes) : "—"}
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 px-4 py-3">
                <p className="text-[11px] font-medium text-emerald-200">Overtime</p>
                <p className="mt-1 text-xl font-semibold tabular-nums">
                  {report ? formatHours(report.attendanceSummary.totalOvertimeMinutes) : "—"}
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 px-4 py-3">
                <p className="text-[11px] font-medium text-emerald-200">Approved leave ({selectedYear})</p>
                <p className="mt-1 text-xl font-semibold tabular-nums">
                  {report ? `${report.leaveSummary.totalApprovedDaysInYear}d` : "—"}
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 px-4 py-3">
                <p className="text-[11px] font-medium text-amber-200">Open corrections</p>
                <p className="mt-1 text-xl font-semibold tabular-nums">
                  {report ? report.attendanceSummary.pendingCorrections : "—"}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">On-time check-ins</p>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-emerald-700">
              {report?.attendanceSummary.presentDays ?? "—"}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Avg {report ? formatHours(report.attendanceSummary.averageWorkedMinutesPerDay) : "—"} / workday
            </p>
          </article>
          <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Late & half-day marks</p>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-amber-600">
              {report
                ? report.attendanceSummary.lateDays + report.attendanceSummary.halfDays
                : "—"}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {report
                ? `${report.attendanceSummary.lateDays} late · ${report.attendanceSummary.halfDays} half-day`
                : "Loading…"}
            </p>
          </article>
          <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Leave days in {selectedMonth}</p>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-violet-700">
              {report?.attendanceSummary.onLeaveDays ?? "—"}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {report
                ? `${report.leaveSummary.halfDayRequestsInMonth} half-day requests this month`
                : "Loading…"}
            </p>
          </article>
          <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Pending leave requests</p>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900">
              {report?.leaveSummary.pendingRequestsInMonth ?? "—"}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {report
                ? `${report.leaveSummary.totalPendingDaysInYear}d pending across ${selectedYear}`
                : "Loading…"}
            </p>
          </article>
        </div>
      </section>

      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit flex-wrap rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          {(
            [
              { key: "overview", label: "Overview & trends", visible: true },
              { key: "individual", label: "Individual report", visible: true },
              { key: "compare", label: "Compare employees", visible: canOrgAccess },
              { key: "attendance", label: "Attendance & hours", visible: true },
              { key: "leave", label: "Leave utilization", visible: true },
            ] as const
          )
            .filter((tab) => tab.visible)
            .map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  activeTab === tab.key
                    ? "bg-emerald-700 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
        </div>

        {(activeTab === "attendance" || activeTab === "leave") && rows.length > 0 && (
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Filter by employee or role…"
            className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10 sm:w-64"
          />
        )}
      </div>

      {activeTab === "individual" ? (
        <EmployeeReportView
          selectedUid={canOrgAccess ? selectedEmployeeUid : employee.uid}
          onSelectUid={setSelectedEmployeeUid}
          availableEmployees={report?.employeeBreakdown ?? []}
          canSelectAnyEmployee={canOrgAccess}
          isImpersonated={Boolean(employee.impersonatedBy)}
          month={selectedMonth}
          year={selectedYear}
        />
      ) : activeTab === "compare" && canOrgAccess ? (
        <EmployeeComparisonView
          month={selectedMonth}
          year={selectedYear}
          onInspectEmployee={(uid) => {
            setSelectedEmployeeUid(uid);
            setActiveTab("individual");
          }}
        />
      ) : reportQuery.isLoading ? (
        <div className="mt-6 grid min-h-60 place-items-center rounded-2xl border border-slate-200/80 bg-white text-sm text-slate-500">
          Loading report charts and tables…
        </div>
      ) : !report ? null : activeTab === "overview" ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Daily attendance & leave trend</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Day-by-day activity across {report.period.monthLabel}.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 text-[11px] font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-emerald-500" /> Present
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-amber-400" /> Late / Half-day
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-violet-500" /> On leave
                </span>
              </div>
            </div>

            <div className="mt-6 flex h-52 items-end gap-1 overflow-x-auto pb-2">
              {report.dailyTrend.map((day) => {
                const lateCombined = day.late + day.halfDay;
                const total = day.present + lateCombined + day.onLeave;
                const presentPct = (day.present / maxDailyTotal) * 100;
                const latePct = (lateCombined / maxDailyTotal) * 100;
                const leavePct = (day.onLeave / maxDailyTotal) * 100;
                const dayNumber = day.date.slice(8, 10);

                return (
                  <div
                    key={day.date}
                    title={`${day.date}: ${day.present} present, ${lateCombined} late/half-day, ${day.onLeave} on leave (${day.workedHours}h)`}
                    className="flex min-w-[14px] flex-1 flex-col items-center gap-1.5"
                  >
                    <div className="flex h-40 w-full flex-col-reverse overflow-hidden rounded-t-md bg-slate-50">
                      {presentPct > 0 && (
                        <div className="w-full bg-emerald-500" style={{ height: `${presentPct}%` }} />
                      )}
                      {latePct > 0 && (
                        <div className="w-full bg-amber-400" style={{ height: `${latePct}%` }} />
                      )}
                      {leavePct > 0 && (
                        <div className="w-full bg-violet-500" style={{ height: `${leavePct}%` }} />
                      )}
                      {total === 0 && <div className="h-0.5 w-full bg-slate-200" />}
                    </div>
                    <span className="text-[10px] font-medium tabular-nums text-slate-400">
                      {Number(dayNumber)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Leave breakdown ({report.leaveSummary.year})
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Approved and pending days across company categories.
              </p>

              <div className="mt-5 space-y-4">
                {report.leaveSummary.byCategory.map((cat) => {
                  const totalPossible = Math.max(1, cat.annualQuota * Math.max(1, report.headcount));
                  const approvedPct = Math.min(100, (cat.approvedDays / totalPossible) * 100);
                  const pendingPct = Math.min(100 - approvedPct, (cat.pendingDays / totalPossible) * 100);
                  const barColor = LEAVE_BAR_COLORS[cat.leaveType] ?? "bg-emerald-600";

                  return (
                    <div key={cat.leaveType}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">
                          {cat.label}{" "}
                          <span className="font-normal text-slate-400">({cat.annualQuota}d/yr)</span>
                        </span>
                        <span className="tabular-nums text-slate-600">
                          <strong>{cat.approvedDays}d</strong> approved
                          {cat.pendingDays > 0 ? ` · ${cat.pendingDays}d pend` : ""}
                        </span>
                      </div>
                      <div className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-slate-100">
                        {approvedPct > 0 && (
                          <div className={`${barColor}`} style={{ width: `${approvedPct}%` }} />
                        )}
                        {pendingPct > 0 && (
                          <div className="bg-amber-400" style={{ width: `${pendingPct}%` }} />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-base font-semibold text-slate-900">Shift coverage</h2>
              <p className="mt-0.5 text-xs text-slate-500">Assigned schedules for active headcount.</p>
              <ul className="mt-4 space-y-2.5">
                {report.shiftDistribution.map((item) => (
                  <li
                    key={item.shiftName}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">{item.shiftName}</p>
                      <p className="text-slate-500">{item.schedule}</p>
                    </div>
                    <span className="rounded-full bg-white px-2.5 py-1 font-semibold text-slate-700 shadow-xs">
                      {item.employeeCount} {item.employeeCount === 1 ? "person" : "people"}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      ) : activeTab === "attendance" ? (
        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Employee</th>
                  <th className="px-4 py-3.5">Shift</th>
                  <th className="px-4 py-3.5">Present</th>
                  <th className="px-4 py-3.5">Late / Half</th>
                  <th className="px-4 py-3.5">Worked</th>
                  <th className="px-4 py-3.5">Overtime</th>
                  <th className="px-5 py-3.5 text-right">Punctuality</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr key={row.uid} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedEmployeeUid(row.uid);
                          setActiveTab("individual");
                        }}
                        className="flex items-center gap-3 text-left transition hover:text-emerald-700"
                      >
                        <Avatar name={row.name} className="size-9 text-xs" />
                        <div>
                          <p className="font-semibold text-slate-900">{row.name}</p>
                          <p className="text-xs text-slate-500">
                            {row.employeeCode ? `${row.employeeCode} · ` : ""}
                            {row.designation || row.email}
                          </p>
                        </div>
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{row.shiftName}</td>
                    <td className="px-4 py-3.5 font-semibold tabular-nums text-emerald-700">
                      {row.presentDays}d
                    </td>
                    <td className="px-4 py-3.5 text-xs tabular-nums text-slate-700">
                      {row.lateDays} late · {row.halfDays} half
                      {row.lateMinutes > 0 ? (
                        <span className="block text-[11px] text-slate-400">
                          {row.lateMinutes}m total late
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 font-medium tabular-nums text-slate-800">
                      {formatHours(row.workedMinutes)}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium tabular-nums text-slate-600">
                      {formatHours(row.overtimeMinutes)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                          row.punctualityRate >= 85
                            ? "bg-emerald-50 text-emerald-700"
                            : row.punctualityRate >= 60
                              ? "bg-amber-50 text-amber-800"
                              : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {row.punctualityRate}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Employee</th>
                  <th className="px-4 py-3.5">Used ({selectedYear})</th>
                  <th className="px-4 py-3.5">Pending</th>
                  <th className="px-4 py-3.5">Annual left</th>
                  <th className="px-4 py-3.5">Sick left</th>
                  <th className="px-4 py-3.5">Mourning left</th>
                  <th className="px-4 py-3.5">Paternal left</th>
                  <th className="px-5 py-3.5">Unpaid left</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr key={row.uid} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedEmployeeUid(row.uid);
                          setActiveTab("individual");
                        }}
                        className="flex items-center gap-3 text-left transition hover:text-emerald-700"
                      >
                        <Avatar name={row.name} className="size-9 text-xs" />
                        <div>
                          <p className="font-semibold text-slate-900">{row.name}</p>
                          <p className="text-xs text-slate-500">
                            {row.employeeCode ? `${row.employeeCode} · ` : ""}
                            {row.designation || row.email}
                          </p>
                        </div>
                      </button>
                    </td>
                    <td className="px-4 py-3.5 font-semibold tabular-nums text-slate-900">
                      {row.approvedLeaveDaysYear}d
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium tabular-nums text-amber-700">
                      {row.pendingLeaveDaysYear}d
                    </td>
                    <td className="px-4 py-3.5 font-semibold tabular-nums text-emerald-700">
                      {row.remainingBalances.annual}d
                    </td>
                    <td className="px-4 py-3.5 font-semibold tabular-nums text-sky-700">
                      {row.remainingBalances.sick}d
                    </td>
                    <td className="px-4 py-3.5 font-semibold tabular-nums text-slate-700">
                      {row.remainingBalances.mourning}d
                    </td>
                    <td className="px-4 py-3.5 font-semibold tabular-nums text-violet-700">
                      {row.remainingBalances.paternal}d
                    </td>
                    <td className="px-5 py-3.5 font-semibold tabular-nums text-amber-700">
                      {row.remainingBalances.unpaid}d
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
