"use client";

import { useQuery } from "@tanstack/react-query";
import { Avatar } from "@/components/atoms/Avatar";
import { hrmsApi } from "@/lib/hrms-api";

function getCompanyToday(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values["year"]}-${values["month"]}-${values["day"]}`;
}

function formatTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(date);
}

export function TodayAttendedList() {
  const attendance = useQuery({
    queryKey: ["attendance", "directory"],
    queryFn: hrmsApi.attendanceList,
  });

  const today = getCompanyToday();
  const attendedToday = (attendance.data ?? []).filter((record) =>
    record.date === today && Boolean(record.clockIn),
  );

  return (
    <article className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm shadow-slate-200/40 sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-sky-700">LIVE ATTENDANCE</p>
          <h2 className="mt-2 font-semibold text-slate-900">Employees attended today</h2>
        </div>
        <span className="rounded-full bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700">
          {attendedToday.length} attended
        </span>
      </div>

      {attendance.isLoading ? (
        <p className="mt-5 text-sm text-slate-500">Loading today’s attendance…</p>
      ) : attendance.isError ? (
        <p className="mt-5 text-sm text-red-600">Unable to load today’s attendance.</p>
      ) : attendedToday.length === 0 ? (
        <div className="mt-5 rounded-xl bg-slate-50 px-4 py-8 text-center">
          <p className="text-sm font-medium text-slate-700">No employees have clocked in yet</p>
          <p className="mt-1 text-xs text-slate-400">The list will update when employees clock in.</p>
        </div>
      ) : (
        <div className="mt-5 divide-y divide-slate-100">
          {attendedToday.map((record, index) => (
            <div key={`${record.employeeEmail ?? record.employeeName ?? "employee"}-${record.date}-${index}`} className="flex items-center justify-between gap-3 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={record.employeeName || "Employee"} className="ring-slate-100" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{record.employeeName || "Employee"}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">{record.employeeDesignation || record.employeeEmail || "Team member"}</p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-xs text-slate-400">Clocked in</p>
                <p className="mt-0.5 text-sm font-semibold text-slate-800">{formatTime(record.clockIn)}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
