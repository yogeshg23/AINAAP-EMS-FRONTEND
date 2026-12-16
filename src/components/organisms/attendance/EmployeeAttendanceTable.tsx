"use client";

import { useQuery } from "@tanstack/react-query";
import { hrmsApi } from "@/lib/hrms-api";

function formatDate(value: string): string {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", { year: "numeric", month: "short", day: "numeric" }).format(date);
}

function formatTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(date);
}

function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}

export function EmployeeAttendanceTable() {
  const attendance = useQuery({
    queryKey: ["attendance", "mine"],
    queryFn: hrmsApi.attendanceMine,
  });

  return (
    <div>
      <div>
        <p className="text-xs font-semibold tracking-[0.16em] text-emerald-700">MY ATTENDANCE</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">Attendance</h1>
        <p className="mt-2 text-sm text-slate-500">Review your recorded work attendance.</p>
      </div>

      <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
        {attendance.isLoading ? (
          <div className="grid min-h-64 place-items-center text-sm text-slate-500">Loading attendance…</div>
        ) : attendance.isError ? (
          <div className="grid min-h-64 place-items-center px-6 text-center">
            <div><p className="text-sm font-semibold text-slate-800">Unable to load attendance</p><p className="mt-1 text-xs text-slate-500">Check your connection and try again.</p></div>
          </div>
        ) : !attendance.data?.length ? (
          <div className="grid min-h-64 place-items-center px-6 text-center">
            <div><p className="text-sm font-semibold text-slate-800">No attendance records yet</p><p className="mt-1 text-xs text-slate-500">Clock in from the dashboard to start today’s record.</p></div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                  <th className="px-6 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Clock in</th>
                  <th className="px-4 py-3.5">Clock out</th>
                  <th className="px-4 py-3.5">Office time</th>
                  <th className="px-4 py-3.5">Net time</th>
                  <th className="px-6 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendance.data.map((record) => (
                  <tr key={`${record.date}-${record.clockIn ?? "none"}`} className="transition hover:bg-slate-50/60">
                    <td className="px-6 py-4 text-sm font-semibold text-slate-900">{formatDate(record.date)}</td>
                    <td className="px-4 py-4 text-sm text-slate-600">{formatTime(record.clockIn)}</td>
                    <td className="px-4 py-4 text-sm text-slate-600">{formatTime(record.clockOut)}</td>
                    <td className="px-4 py-4 text-sm text-slate-600">{formatDuration(record.totalOfficeMinutes)}</td>
                    <td className="px-4 py-4 text-sm text-slate-600">{formatDuration(record.netWorkingMinutes)}</td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-700">
                        <span className="size-1.5 rounded-full bg-emerald-500" />
                        {record.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
