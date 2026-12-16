"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Avatar } from "@/components/atoms/Avatar";
import { Button } from "@/components/atoms/Button";
import { ApiError, hrmsApi } from "@/lib/hrms-api";

function formatHours(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0 && mins === 0) return "0h";
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function EmployeeComparisonView({
  month,
  year,
  onInspectEmployee,
}: {
  month: string;
  year: number;
  onInspectEmployee: (uid: string) => void;
}) {
  const [selectedUids, setSelectedUids] = useState<string[]>([]);

  const compareQuery = useQuery({
    queryKey: ["reports", "compare", selectedUids.join(","), month, year],
    queryFn: () =>
      hrmsApi.compareEmployeesReport({
        ...(selectedUids.length ? { uids: selectedUids } : {}),
        month,
        year,
      }),
  });

  const data = compareQuery.data;
  const activeUids = selectedUids.length
    ? selectedUids
    : (data?.employees.map((e) => e.uid) ?? []);

  function toggleUid(uid: string) {
    const base = activeUids;
    if (base.includes(uid)) {
      if (base.length <= 1) return;
      setSelectedUids(base.filter((item) => item !== uid));
    } else {
      if (base.length >= 6) return;
      setSelectedUids([...base, uid]);
    }
  }

  const maxWorkedMinutes = Math.max(
    1,
    ...(data?.employees.map((e) => e.attendance.workedMinutes) ?? [1]),
  );

  return (
    <div className="mt-6 space-y-6">
      {data && (
        <>
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Compare employees ({activeUids.length} selected)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Select up to 6 employees to compare attendance punctuality, worked hours, leave balances, and project delivery side-by-side.
                </p>
              </div>
              {selectedUids.length > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-8 px-3 text-xs"
                  onClick={() => setSelectedUids([])}
                >
                  Reset selection
                </Button>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {data.availableEmployees.map((emp) => {
                const selected = activeUids.includes(emp.uid);
                return (
                  <button
                    key={emp.uid}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleUid(emp.uid)}
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      selected
                        ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span>{emp.name}</span>
                    {emp.employeeCode && (
                      <span className="text-[10px] opacity-70">{emp.employeeCode}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <div className="rounded-3xl bg-[#102c28] p-6 text-white shadow-sm sm:p-7">
            <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
              <div>
                <span className="text-[11px] font-semibold tracking-[0.16em] text-emerald-300">
                  ORGANIZATION BENCHMARK · {data.period.monthLabel.toUpperCase()}
                </span>
                <h3 className="mt-2 text-2xl font-semibold">
                  {data.teamBenchmark.avgPunctualityRate}% average punctuality
                </h3>
                <p className="mt-1 text-sm text-slate-300">
                  Baseline calculated across all {data.teamBenchmark.headcount} active employees.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl bg-white/10 px-4 py-3">
                  <p className="text-[11px] text-emerald-200">Avg worked</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">
                    {data.teamBenchmark.avgWorkedHours}h
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 px-4 py-3">
                  <p className="text-[11px] text-emerald-200">Avg overtime</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">
                    {data.teamBenchmark.avgOvertimeHours}h
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 px-4 py-3">
                  <p className="text-[11px] text-emerald-200">Avg leave ({data.period.year})</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">
                    {data.teamBenchmark.avgApprovedLeaveDays}d
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 px-4 py-3">
                  <p className="text-[11px] text-emerald-200">Avg project progress</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">
                    {data.teamBenchmark.avgProjectProgress}%
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
              <h3 className="text-base font-semibold text-slate-900">
                Attendance punctuality comparison
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                On-time arrival rate vs {data.teamBenchmark.avgPunctualityRate}% team benchmark.
              </p>

              <div className="mt-5 space-y-4">
                {data.employees.map((emp) => {
                  const delta = emp.attendance.punctualityDeltaVsTeam;
                  const tone =
                    emp.attendance.punctualityRate >= 85
                      ? "bg-emerald-500"
                      : emp.attendance.punctualityRate >= 60
                        ? "bg-amber-400"
                        : "bg-rose-500";
                  return (
                    <div key={emp.uid}>
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-semibold text-slate-800">{emp.name}</span>
                        <div className="flex items-center gap-2 tabular-nums">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              delta >= 0
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-rose-50 text-rose-700"
                            }`}
                          >
                            {delta >= 0 ? `+${delta}%` : `${delta}%`} vs avg
                          </span>
                          <strong className="text-slate-900">{emp.attendance.punctualityRate}%</strong>
                        </div>
                      </div>
                      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${tone}`}
                          style={{ width: `${Math.max(3, emp.attendance.punctualityRate)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
              <h3 className="text-base font-semibold text-slate-900">
                Worked hours & project progress
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Relative monthly net hours worked alongside average project milestone completion.
              </p>

              <div className="mt-5 space-y-4">
                {data.employees.map((emp) => {
                  const workedPct = (emp.attendance.workedMinutes / maxWorkedMinutes) * 100;
                  return (
                    <div key={emp.uid}>
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-semibold text-slate-800">{emp.name}</span>
                        <span className="tabular-nums text-slate-600">
                          <strong className="text-slate-900">
                            {formatHours(emp.attendance.workedMinutes)}
                          </strong>{" "}
                          · Projects {emp.projects.averageProgress}%
                        </span>
                      </div>
                      <div className="mt-1.5 grid grid-cols-2 gap-2">
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-emerald-600"
                            style={{ width: `${Math.max(4, workedPct)}%` }}
                          />
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-sky-600"
                            style={{ width: `${Math.max(4, emp.projects.averageProgress)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
              <h3 className="font-semibold text-slate-900">Side-by-side comparison matrix</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Click any employee name to open their full individual report and project timeline.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Metric</th>
                    {data.employees.map((emp) => (
                      <th key={emp.uid} className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => onInspectEmployee(emp.uid)}
                          className="flex items-center gap-2 text-left text-slate-900 transition hover:text-emerald-700"
                        >
                          <Avatar name={emp.name} className="size-7 text-[10px]" />
                          <div>
                            <span className="block font-semibold">{emp.name}</span>
                            <span className="block text-[10px] font-normal text-slate-400">
                              View report →
                            </span>
                          </div>
                        </button>
                      </th>
                    ))}
                    <th className="px-5 py-3.5 text-emerald-800">Team avg</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  <tr>
                    <td className="px-5 py-3 font-medium text-slate-600">Punctuality rate</td>
                    {data.employees.map((emp) => (
                      <td key={emp.uid} className="px-4 py-3 font-semibold tabular-nums text-slate-900">
                        {emp.attendance.punctualityRate}%
                      </td>
                    ))}
                    <td className="px-5 py-3 font-semibold tabular-nums text-emerald-700">
                      {data.teamBenchmark.avgPunctualityRate}%
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3 font-medium text-slate-600">Present / Late / Half</td>
                    {data.employees.map((emp) => (
                      <td key={emp.uid} className="px-4 py-3 tabular-nums text-slate-700">
                        {emp.attendance.presentDays} / {emp.attendance.lateDays} / {emp.attendance.halfDays}
                      </td>
                    ))}
                    <td className="px-5 py-3 text-slate-400">—</td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3 font-medium text-slate-600">Late minutes</td>
                    {data.employees.map((emp) => (
                      <td key={emp.uid} className="px-4 py-3 tabular-nums text-slate-700">
                        {emp.attendance.lateMinutes}m
                      </td>
                    ))}
                    <td className="px-5 py-3 tabular-nums text-emerald-700">
                      {data.teamBenchmark.avgLateMinutes}m
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3 font-medium text-slate-600">Worked / Overtime</td>
                    {data.employees.map((emp) => (
                      <td key={emp.uid} className="px-4 py-3 tabular-nums text-slate-800">
                        {formatHours(emp.attendance.workedMinutes)} / {formatHours(emp.attendance.overtimeMinutes)}
                      </td>
                    ))}
                    <td className="px-5 py-3 tabular-nums text-emerald-700">
                      {data.teamBenchmark.avgWorkedHours}h / {data.teamBenchmark.avgOvertimeHours}h
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3 font-medium text-slate-600">
                      Leave approved ({data.period.year})
                    </td>
                    {data.employees.map((emp) => (
                      <td key={emp.uid} className="px-4 py-3 tabular-nums text-slate-800">
                        {emp.leave.approvedDaysYear}d ({emp.leave.pendingDaysYear}d pend)
                      </td>
                    ))}
                    <td className="px-5 py-3 tabular-nums text-emerald-700">
                      {data.teamBenchmark.avgApprovedLeaveDays}d
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3 font-medium text-slate-600">
                      Remaining paid leave (Ann/Sick/Mour/Pat)
                    </td>
                    {data.employees.map((emp) => (
                      <td key={emp.uid} className="px-4 py-3 tabular-nums text-slate-700">
                        {emp.leave.remainingBalances.annual} / {emp.leave.remainingBalances.sick} /{" "}
                        {emp.leave.remainingBalances.mourning} / {emp.leave.remainingBalances.paternal}
                      </td>
                    ))}
                    <td className="px-5 py-3 text-slate-400">—</td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3 font-medium text-slate-600">
                      Project timeline (Done / Total · Progress)
                    </td>
                    {data.employees.map((emp) => (
                      <td key={emp.uid} className="px-4 py-3 tabular-nums text-slate-800">
                        {emp.projects.completed}/{emp.projects.total} ·{" "}
                        <strong>{emp.projects.averageProgress}%</strong>
                        {emp.projects.delayed > 0 ? (
                          <span className="ml-1 text-rose-600">({emp.projects.delayed} delayed)</span>
                        ) : null}
                      </td>
                    ))}
                    <td className="px-5 py-3 font-semibold tabular-nums text-emerald-700">
                      {data.teamBenchmark.avgProjectProgress}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {compareQuery.isLoading && (
        <div className="grid min-h-60 place-items-center rounded-2xl border border-slate-200/80 bg-white text-sm text-slate-500">
          Loading employee comparison…
        </div>
      )}

      {compareQuery.isError && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {compareQuery.error instanceof ApiError
            ? compareQuery.error.message
            : "Unable to load employee comparison."}
        </p>
      )}
    </div>
  );
}
