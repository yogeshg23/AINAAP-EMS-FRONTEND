"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Avatar } from "@/components/atoms/Avatar";
import { Button } from "@/components/atoms/Button";
import { ApiError, hrmsApi } from "@/lib/hrms-api";
import { Permission, hasPermission } from "@/lib/permissions";
import { AttendanceCorrectionStatus, type AttendanceRecord } from "@/lib/types/attendance";
import type { Employee } from "@/lib/types/employee";
import { LeaveRequestStatus, type LeaveRequest } from "@/lib/types/leave";
import { AttendanceCorrectionForm } from "./AttendanceCorrectionForm";

function formatTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function formatDate(value: string): string {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  const day = new Intl.DateTimeFormat("en", { weekday: "short" }).format(date);
  const month = new Intl.DateTimeFormat("en", { month: "short" }).format(date);
  return `${day}, ${month} ${date.getDate()}`;
}

function formatHoursMinutes(minutes: number): string {
  if (!minutes) return "0h";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function attendanceStatusLabel(status: string): string {
  return status.replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function attendanceStatusBadge(status: string): { pill: string; dot: string } {
  const normalized = status.toLowerCase();
  if (normalized === "present") return { pill: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" };
  if (normalized === "late") return { pill: "bg-amber-50 text-amber-800", dot: "bg-amber-500" };
  if (normalized === "half-day") return { pill: "bg-orange-50 text-orange-700", dot: "bg-orange-500" };
  if (normalized === "on-leave") return { pill: "bg-violet-50 text-violet-700", dot: "bg-violet-500" };
  if (normalized === "absent") return { pill: "bg-rose-50 text-rose-700", dot: "bg-rose-500" };
  return { pill: "bg-slate-100 text-slate-600", dot: "bg-slate-400" };
}

function attendanceStatusTone(status: string): string {
  return attendanceStatusBadge(status).dot;
}

function startOfWeek(date: Date): Date {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

function addDays(date: Date, count: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + count);
  return result;
}

function csvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  return `"${str.replaceAll('"', '""')}"`;
}

function exportAttendanceCsv(records: AttendanceRecord[], includeEmployee: boolean) {
  const headers = [
    ...(includeEmployee ? ["Employee", "Email", "Designation"] : []),
    "Date",
    "Status",
    "Clock In",
    "Clock Out",
    "Break (min)",
    "Late (min)",
    "Net Worked (hours)",
    "Overtime (min)",
  ];
  const rows = records.map((record) => [
    ...(includeEmployee
      ? [record.employeeName ?? "", record.employeeEmail ?? "", record.employeeDesignation ?? ""]
      : []),
    record.date,
    attendanceStatusLabel(record.status),
    formatTime(record.clockIn),
    formatTime(record.clockOut),
    record.totalBreakMinutes,
    record.lateMinutes,
    (record.netWorkingMinutes / 60).toFixed(2),
    record.overtimeMinutes,
  ]);
  const csv = [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `attendance-records-${toIsoDate(new Date())}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function computeApprovedLeaveDays(
  leaves: LeaveRequest[],
  fromDate: string,
  toDate: string,
): number {
  const approved = leaves.filter((leave) => leave.status === LeaveRequestStatus.APPROVED);
  let total = 0;
  for (const leave of approved) {
    const startStr = leave.startDate.slice(0, 10);
    const endStr = leave.endDate.slice(0, 10);
    const effectiveStart = fromDate && fromDate > startStr ? fromDate : startStr;
    const effectiveEnd = toDate && toDate < endStr ? toDate : endStr;
    if (effectiveStart > effectiveEnd) continue;
    if (leave.isHalfDay) {
      total += 0.5;
      continue;
    }
    const s = new Date(`${effectiveStart}T00:00:00.000Z`);
    const e = new Date(`${effectiveEnd}T00:00:00.000Z`);
    if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime())) {
      total += Math.round((e.getTime() - s.getTime()) / 86_400_000) + 1;
    }
  }
  return Math.round(total * 2) / 2;
}

function WeeklyHoursChart({
  records,
  canViewAll,
  employees,
  employeesLoading,
  employeesError,
}: {
  records: AttendanceRecord[];
  canViewAll: boolean;
  employees: Employee[];
  employeesLoading: boolean;
  employeesError: boolean;
}) {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const weekEnd = addDays(weekStart, 6);
  const startDate = toIsoDate(weekStart);
  const endDate = toIsoDate(weekEnd);
  const weekRecords = records.filter((record) => record.date >= startDate && record.date <= endDate);
  const rangeLabel = `${new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(weekStart)} – ${new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(weekEnd)}`;

  const dailyHours = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(weekStart, index);
    const isoDate = toIsoDate(date);
    const hours = weekRecords
      .filter((record) => record.date === isoDate)
      .reduce((total, record) => total + record.netWorkingMinutes / 60, 0);
    return {
      date: isoDate,
      label: new Intl.DateTimeFormat("en", { weekday: "short" }).format(date),
      hours,
    };
  });

  const employeeHours = employees
    .map((person) => {
      const email = person.email.toLowerCase();
      const name = person.name.trim().toLowerCase();
      const hours = weekRecords
        .filter(
          (record) =>
            record.employeeEmail?.toLowerCase() === email ||
            (!record.employeeEmail && record.employeeName?.trim().toLowerCase() === name),
        )
        .reduce((total, record) => total + record.netWorkingMinutes / 60, 0);
      return { uid: person.uid, label: person.name, detail: person.designation || person.email, hours };
    })
    .sort((left, right) => right.hours - left.hours || left.label.localeCompare(right.label));

  const totalHours = weekRecords.reduce((total, record) => total + record.netWorkingMinutes / 60, 0);
  const maximumHours = Math.max(1, ...dailyHours.map((day) => day.hours));
  const maximumEmployeeHours = Math.max(1, ...employeeHours.map((person) => person.hours));

  return (
    <section className="p-4 sm:p-6" aria-labelledby="weekly-hours-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="weekly-hours-title" className="text-base font-semibold text-slate-900">
            {canViewAll ? "Weekly hours by employee" : "Your weekly hours"}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {canViewAll
              ? "Compare recorded work hours across your team."
              : "Compare your recorded work hours day by day."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWeekStart((current) => addDays(current, -7))}
            aria-label="Previous week"
            className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50"
          >
            ‹
          </button>
          <span className="min-w-36 text-center text-xs font-semibold text-slate-700">
            {rangeLabel}
          </span>
          <button
            type="button"
            onClick={() => setWeekStart((current) => addDays(current, 7))}
            aria-label="Next week"
            className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50"
          >
            ›
          </button>
          <button
            type="button"
            onClick={() => setWeekStart(startOfWeek(new Date()))}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            This week
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800">
          {totalHours.toFixed(1)} {canViewAll ? "team hours" : "hours this week"}
        </span>
        <span className="rounded-full bg-slate-100 px-3 py-1.5 font-medium text-slate-600">
          {weekRecords.length} attendance {weekRecords.length === 1 ? "record" : "records"}
        </span>
      </div>

      {canViewAll ? (
        employeesLoading ? (
          <p className="mt-6 rounded-xl bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
            Loading employee comparison…
          </p>
        ) : employeesError ? (
          <p role="alert" className="mt-6 rounded-xl bg-rose-50 px-4 py-10 text-center text-sm text-rose-700">
            Unable to load the employee comparison.
          </p>
        ) : employeeHours.length === 0 ? (
          <p className="mt-6 rounded-xl bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
            No employee accounts are available to compare.
          </p>
        ) : (
          <div className="mt-6 max-h-96 space-y-4 overflow-y-auto pr-1" role="list" aria-label="Employee weekly work hours">
            {employeeHours.map((person) => (
              <div key={person.uid} role="listitem" aria-label={`${person.label}: ${person.hours.toFixed(1)} hours`}>
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-800">{person.label}</p>
                    <p className="truncate text-[11px] text-slate-400">{person.detail}</p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-700">
                    {person.hours.toFixed(1)}h
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-[width] duration-300"
                    style={{
                      width: `${person.hours === 0 ? 0 : Math.max(2, (person.hours / maximumEmployeeHours) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="mt-6 grid grid-cols-7 gap-2" role="list" aria-label="Daily work hours for the selected week">
          {dailyHours.map((day) => (
            <div key={day.date} role="listitem" aria-label={`${formatDate(day.date)}: ${day.hours.toFixed(1)} hours`} className="min-w-0 text-center">
              <span className="text-[10px] font-semibold tabular-nums text-slate-600 sm:text-xs">
                {day.hours.toFixed(1)}h
              </span>
              <div className="mt-2 flex h-36 items-end justify-center rounded-lg bg-slate-50 px-1 pb-1">
                <div
                  className="w-full max-w-8 rounded-t-md bg-emerald-500 transition-[height] duration-300"
                  style={{ height: `${day.hours === 0 ? 2 : Math.max(4, (day.hours / maximumHours) * 100)}%` }}
                  title={`${day.hours.toFixed(1)} hours`}
                />
              </div>
              <p className="mt-2 text-[10px] font-semibold text-slate-700 sm:text-xs">{day.label}</p>
              <p className="text-[9px] text-slate-400 sm:text-[10px]">
                {new Intl.DateTimeFormat("en", { month: "numeric", day: "numeric" }).format(
                  new Date(`${day.date}T12:00:00`),
                )}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function AttendanceCalendar({
  records,
  approvedLeaves,
  canViewAll,
}: {
  records: AttendanceRecord[];
  approvedLeaves: LeaveRequest[];
  canViewAll: boolean;
}) {
  const today = new Date();
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(() => toIsoDate(today));
  const monthLabel = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(month);

  const recordsByDate = useMemo(() => {
    const grouped = new Map<string, AttendanceRecord[]>();
    for (const record of records) {
      const current = grouped.get(record.date) ?? [];
      current.push(record);
      grouped.set(record.date, current);
    }
    return grouped;
  }, [records]);

  const calendarDays = useMemo(() => {
    const firstWeekday = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
    return Array.from({ length: cellCount }, (_, index) => {
      const date = new Date(month.getFullYear(), month.getMonth(), index - firstWeekday + 1);
      return {
        date: toIsoDate(date),
        day: date.getDate(),
        isCurrentMonth: date.getMonth() === month.getMonth(),
      };
    });
  }, [month]);

  const selectedRecords = recordsByDate.get(selectedDate) ?? [];
  const selectedLeaves = approvedLeaves.filter(
    (leave) =>
      leave.startDate.slice(0, 10) <= selectedDate && leave.endDate.slice(0, 10) >= selectedDate,
  );

  function changeMonth(offset: number) {
    const nextMonth = new Date(month.getFullYear(), month.getMonth() + offset, 1);
    setMonth(nextMonth);
    setSelectedDate(toIsoDate(nextMonth));
  }

  function showToday() {
    const currentDate = new Date();
    setMonth(new Date(currentDate.getFullYear(), currentDate.getMonth(), 1));
    setSelectedDate(toIsoDate(currentDate));
  }

  return (
    <div className="p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Attendance & leave calendar</h3>
          <p className="mt-1 text-xs text-slate-500">
            {canViewAll
              ? "Browse team attendance and approved leaves day by day."
              : "Browse your attendance and approved leave days."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={showToday}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Today
          </button>
          <div className="flex items-center rounded-lg border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => changeMonth(-1)}
              aria-label="Previous month"
              className="grid size-9 place-items-center rounded-l-lg text-slate-600 transition hover:bg-slate-50"
            >
              ‹
            </button>
            <span className="min-w-32 px-2 text-center text-sm font-semibold text-slate-800">
              {monthLabel}
            </span>
            <button
              type="button"
              onClick={() => changeMonth(1)}
              aria-label="Next month"
              className="grid size-9 place-items-center rounded-r-lg text-slate-600 transition hover:bg-slate-50"
            >
              ›
            </button>
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-7 gap-1.5 sm:gap-2" role="group" aria-label={`${monthLabel} attendance`}>
        {(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const).map((weekday) => (
          <div
            key={weekday}
            className="py-2 text-center text-[10px] font-semibold uppercase tracking-wide text-slate-400 sm:text-xs"
          >
            {weekday}
          </div>
        ))}
        {calendarDays.map((day) => {
          const dayRecords = recordsByDate.get(day.date) ?? [];
          const dayLeaves = approvedLeaves.filter(
            (leave) => leave.startDate.slice(0, 10) <= day.date && leave.endDate.slice(0, 10) >= day.date,
          );
          const selected = day.date === selectedDate;
          const isToday = day.date === toIsoDate(today);
          const statuses = [
            ...new Set(dayRecords.map((record) => record.status)),
            ...(dayLeaves.length ? ["on-leave"] : []),
          ];
          return (
            <button
              key={day.date}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                setSelectedDate(day.date);
                if (!day.isCurrentMonth) {
                  const date = new Date(`${day.date}T12:00:00`);
                  setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
                }
              }}
              className={`flex min-h-[4.5rem] flex-col items-center justify-center gap-1 rounded-xl border p-1 transition sm:min-h-[5rem] sm:gap-1.5 ${
                selected
                  ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-600/10"
                  : "border-slate-100 bg-white hover:border-emerald-200 hover:bg-slate-50"
              } ${day.isCurrentMonth ? "" : "opacity-45"}`}
            >
              <span
                className={`grid size-7 place-items-center rounded-full text-xs font-semibold sm:size-8 sm:text-sm ${
                  isToday ? "bg-slate-900 text-white" : selected ? "text-emerald-800" : "text-slate-700"
                }`}
              >
                {day.day}
              </span>
              <span className="flex h-2 items-center justify-center gap-1" aria-hidden="true">
                {statuses.slice(0, 4).map((status, index) => (
                  <span key={`${status}-${index}`} className={`size-1.5 rounded-full ${attendanceStatusTone(status)}`} />
                ))}
              </span>
              <span className="text-[9px] leading-none text-slate-400 sm:text-[10px]">
                {dayRecords.length + dayLeaves.length > 0
                  ? `${dayRecords.length + dayLeaves.length}`
                  : ""}
              </span>
            </button>
          );
        })}
      </div>

      <section className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4" aria-live="polite">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="text-sm font-semibold text-slate-900">{formatDate(selectedDate)}</h4>
          <span className="text-xs text-slate-500">
            {selectedRecords.length} attendance · {selectedLeaves.length} approved leave
          </span>
        </div>

        {selectedLeaves.length > 0 && (
          <div className="mt-3 space-y-2">
            {selectedLeaves.map((leave) => {
              const name =
                typeof leave.employeeId === "object" && leave.employeeId
                  ? leave.employeeId.name
                  : "Employee";
              return (
                <div
                  key={leave._id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-violet-200 bg-violet-50/70 px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-violet-950">
                    {canViewAll ? `${name} · ` : ""}
                    {leave.leaveType} leave{leave.isHalfDay ? " (0.5d)" : ""}
                  </span>
                  <span className="text-violet-700">{leave.reason}</span>
                </div>
              );
            })}
          </div>
        )}

        {selectedRecords.length === 0 && selectedLeaves.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No attendance or leave recorded for this day.</p>
        ) : (
          <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
            {selectedRecords.map((record, index) => (
              <article
                key={`${record.employeeEmail ?? record.employeeName ?? "attendance"}-${record.date}-${index}`}
                className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-800">
                    {canViewAll ? record.employeeName || record.employeeEmail || "Employee" : "Your attendance"}
                  </p>
                  {canViewAll && record.employeeEmail && (
                    <p className="truncate text-xs text-slate-500">{record.employeeEmail}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`size-2 rounded-full ${attendanceStatusTone(record.status)}`} />
                    {attendanceStatusLabel(record.status)}
                  </span>
                  <span>In {formatTime(record.clockIn)}</span>
                  <span>Out {formatTime(record.clockOut)}</span>
                  <span>{formatHoursMinutes(record.netWorkingMinutes)}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function AttendanceManagement({
  employee,
  embedded = false,
}: {
  employee: Employee;
  embedded?: boolean;
}) {
  const queryClient = useQueryClient();
  const canViewAll = hasPermission(employee.roles, Permission.ATTENDANCE_VIEW_ALL);
  const canEditAttendance = hasPermission(employee.roles, Permission.ATTENDANCE_EDIT);

  const [viewMode, setViewMode] = useState<"list" | "calendar" | "chart" | "corrections">("list");
  const [prefillCorrectionDate, setPrefillCorrectionDate] = useState("");
  const [correctionFormKey, setCorrectionFormKey] = useState(0);

  const [expandedRequest, setExpandedRequest] = useState<string | null>(null);
  const [correctionFilter, setCorrectionFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [correctionSearch, setCorrectionSearch] = useState("");
  const [reviewNoteById, setReviewNoteById] = useState<Record<string, string>>({});

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const records = useQuery({
    queryKey: ["attendance", canViewAll ? "directory" : "mine"],
    queryFn: canViewAll ? hrmsApi.attendanceList : hrmsApi.attendanceMine,
  });

  const leavesQuery = useQuery({
    queryKey: ["leave-requests", canViewAll ? "all" : employee.uid],
    queryFn: hrmsApi.leaveRequests,
  });

  const teamEmployees = useQuery({
    queryKey: ["employees", "attendance-chart"],
    queryFn: hrmsApi.activeEmployees,
    enabled: canViewAll && viewMode === "chart",
  });

  const corrections = useQuery({
    queryKey: ["attendance", canViewAll ? "corrections" : "corrections-mine"],
    queryFn: canViewAll ? hrmsApi.attendanceCorrections : hrmsApi.attendanceCorrectionsMine,
  });

  const review = useMutation({
    mutationFn: ({
      id,
      status,
      reviewNote,
    }: {
      id: string;
      status: "approved" | "rejected";
      reviewNote?: string;
    }) => hrmsApi.reviewAttendanceCorrection(id, status, reviewNote),
    onSuccess: async () => {
      setExpandedRequest(null);
      await queryClient.invalidateQueries({ queryKey: ["attendance"] });
    },
  });

  const filteredRecords = useMemo(() => {
    const data = records.data ?? [];
    const query = searchQuery.trim().toLowerCase();
    return data.filter((record) => {
      if (fromDate && record.date < fromDate) return false;
      if (toDate && record.date > toDate) return false;
      if (statusFilter !== "all" && record.status !== statusFilter) return false;
      if (query) {
        const matches = [record.employeeName, record.employeeEmail, record.employeeDesignation]
          .some((val) => val?.toLowerCase().includes(query));
        if (!matches) return false;
      }
      return true;
    });
  }, [fromDate, records.data, searchQuery, statusFilter, toDate]);

  const pageCount = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const pagedRecords = filteredRecords.slice((page - 1) * pageSize, page * pageSize);

  const clockedDays = filteredRecords.filter((record) => Boolean(record.clockIn)).length;
  const workedMinutes = filteredRecords.reduce((sum, r) => sum + r.netWorkingMinutes, 0);
  const overtimeMinutes = filteredRecords.reduce((sum, r) => sum + r.overtimeMinutes, 0);
  const presentOnTimeDays = filteredRecords.filter((r) => r.status === "present").length;
  const lateOrHalfDays = filteredRecords.filter((r) =>
    r.status === "late" || r.status === "half-day",
  ).length;
  const totalLateMinutes = filteredRecords.reduce((sum, r) => sum + r.lateMinutes, 0);
  const punctualityRate = clockedDays > 0 ? Math.round((presentOnTimeDays / clockedDays) * 100) : 100;

  const approvedLeaves = useMemo(
    () => (leavesQuery.data ?? []).filter((leave) => leave.status === LeaveRequestStatus.APPROVED),
    [leavesQuery.data],
  );
  const approvedLeaveDays = useMemo(
    () => computeApprovedLeaveDays(approvedLeaves, fromDate, toDate),
    [approvedLeaves, fromDate, toDate],
  );

  const pendingCorrectionsCount = (corrections.data ?? []).filter(
    (c) => c.status === AttendanceCorrectionStatus.PENDING,
  ).length;

  const filteredCorrections = useMemo(() => {
    const all = corrections.data ?? [];
    const q = correctionSearch.trim().toLowerCase();
    return all.filter((c) => {
      if (correctionFilter !== "all" && c.status !== correctionFilter) return false;
      if (q) {
        const matches = [c.employeeName, c.employeeEmail, c.date, c.reason].some((val) =>
          val?.toLowerCase().includes(q),
        );
        if (!matches) return false;
      }
      return true;
    });
  }, [correctionFilter, correctionSearch, corrections.data]);

  function openCorrectionForDate(date: string) {
    setPrefillCorrectionDate(date);
    setCorrectionFormKey((k) => k + 1);
    setViewMode("corrections");
  }

  return (
    <div className={embedded ? "mt-6 space-y-6" : "space-y-6"}>
      {!embedded && (
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-emerald-700">
            ATTENDANCE MANAGEMENT
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
            {canViewAll ? "Attendance" : "My attendance"}
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            {canViewAll
              ? "Review attendance records, leave overlays, and time corrections."
              : "Review your attendance records and request clock-in/out corrections."}
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Clocked workdays</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">{clockedDays}</p>
          <p className="mt-1 text-xs text-slate-400">Filtered records</p>
        </article>
        <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Net worked hours</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-emerald-700">
            {formatHoursMinutes(workedMinutes)}
          </p>
          <p className="mt-1 text-xs text-slate-400">OT {formatHoursMinutes(overtimeMinutes)}</p>
        </article>
        <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">On-time punctuality</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">
            {punctualityRate}%
          </p>
          <p className="mt-1 text-xs text-slate-400">{presentOnTimeDays} on-time check-ins</p>
        </article>
        <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Late / Half-day</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-amber-600">{lateOrHalfDays}</p>
          <p className="mt-1 text-xs text-slate-400">{totalLateMinutes}m late total</p>
        </article>
        <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Approved leave days</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-violet-700">
            {approvedLeaveDays}d
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {approvedLeaves.length} approved {approvedLeaves.length === 1 ? "request" : "requests"}
          </p>
        </article>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="font-semibold text-slate-900">
              {viewMode === "corrections"
                ? "Attendance corrections"
                : canViewAll
                  ? "Employee attendance log"
                  : "My attendance log"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {viewMode === "corrections"
                ? "Submit corrections for missed or inaccurate check-ins and review team requests."
                : "Switch between list, calendar overlay, weekly hours chart, and attendance corrections."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {filteredRecords.length > 0 && viewMode === "list" && (
              <Button
                type="button"
                variant="secondary"
                className="min-h-9 px-3 text-xs"
                onClick={() => exportAttendanceCsv(filteredRecords, canViewAll)}
              >
                ↓ Export CSV
              </Button>
            )}
            <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1" role="group" aria-label="Attendance view">
              <button
                type="button"
                aria-pressed={viewMode === "list"}
                onClick={() => setViewMode("list")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === "list" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                List
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "calendar"}
                onClick={() => setViewMode("calendar")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === "calendar" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Calendar
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "chart"}
                onClick={() => setViewMode("chart")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === "chart" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Weekly chart
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "corrections"}
                onClick={() => setViewMode("corrections")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === "corrections" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <span>Corrections</span>
                {pendingCorrectionsCount > 0 && (
                  <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                    {pendingCorrectionsCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {viewMode === "corrections" ? (
          <div className="space-y-6 bg-slate-50/40 p-4 sm:p-6">
            {!employee.impersonatedBy && (
              <AttendanceCorrectionForm
                key={`${prefillCorrectionDate}-${correctionFormKey}`}
                initialDate={prefillCorrectionDate}
                embedded
              />
            )}

            {canViewAll && (
              <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="font-semibold text-slate-900">Team correction queue</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Compare original vs requested times and approve or reject with an optional note.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="search"
                      value={correctionSearch}
                      onChange={(event) => setCorrectionSearch(event.target.value)}
                      placeholder="Search employee or date…"
                      className="min-h-9 rounded-xl border border-slate-200 px-3 text-xs text-slate-700"
                    />
                    <div className="flex flex-wrap gap-1">
                      {(["all", "pending", "approved", "rejected"] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setCorrectionFilter(tab)}
                          className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize transition ${
                            correctionFilter === tab
                              ? "bg-slate-900 text-white"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                          }`}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {corrections.isLoading ? (
                  <div className="grid min-h-40 place-items-center text-sm text-slate-500">
                    Loading correction requests…
                  </div>
                ) : corrections.isError ? (
                  <div className="grid min-h-40 place-items-center text-sm text-rose-600">
                    Unable to load attendance correction requests.
                  </div>
                ) : !filteredCorrections.length ? (
                  <div className="grid min-h-40 place-items-center text-sm text-slate-500">
                    No correction requests match this filter.
                  </div>
                ) : (
                  <div className="space-y-3 p-4 sm:p-5">
                    {filteredCorrections.map((correction, index) => {
                      const id = correction._id ?? `${correction.date}-${index}`;
                      const correctionId = correction._id;
                      const open = expandedRequest === id;
                      const isOwn = correction.employeeUid === employee.uid;
                      const noteValue = correctionId ? (reviewNoteById[correctionId] ?? "") : "";

                      return (
                        <article key={id} className="overflow-hidden rounded-xl border border-slate-200">
                          <button
                            type="button"
                            aria-expanded={open}
                            onClick={() => setExpandedRequest(open ? null : id)}
                            className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-slate-50"
                          >
                            <div className="flex items-center gap-3">
                              <Avatar name={correction.employeeName || "Employee"} className="size-9 text-xs" />
                              <div>
                                <p className="text-sm font-semibold text-slate-900">
                                  {correction.employeeName || "Employee"}
                                </p>
                                <p className="mt-0.5 text-xs tabular-nums text-slate-500">
                                  {formatDate(correction.date || "")} ·{" "}
                                  {correction.requestedClockIn ? `In ${formatTime(correction.requestedClockIn)}` : ""}
                                  {correction.requestedClockIn && correction.requestedClockOut ? " · " : ""}
                                  {correction.requestedClockOut ? `Out ${formatTime(correction.requestedClockOut)}` : ""}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                                correction.status === "approved"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : correction.status === "rejected"
                                    ? "bg-rose-50 text-rose-700"
                                    : "bg-amber-50 text-amber-800"
                              }`}
                            >
                              {correction.status}
                            </span>
                          </button>

                          {open && (
                            <div className="border-t border-slate-100 p-4 text-xs">
                              <div className="grid gap-3 sm:grid-cols-2">
                                <div className="rounded-lg bg-slate-50 p-3">
                                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                    Clock-in adjustment
                                  </p>
                                  <p className="mt-1 text-sm font-medium tabular-nums text-slate-800">
                                    {formatTime(correction.originalClockIn)} →{" "}
                                    <strong className="text-emerald-700">
                                      {formatTime(correction.requestedClockIn)}
                                    </strong>
                                  </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 p-3">
                                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                    Clock-out adjustment
                                  </p>
                                  <p className="mt-1 text-sm font-medium tabular-nums text-slate-800">
                                    {formatTime(correction.originalClockOut)} →{" "}
                                    <strong className="text-emerald-700">
                                      {formatTime(correction.requestedClockOut)}
                                    </strong>
                                  </p>
                                </div>
                              </div>

                              <p className="mt-4 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                Reason
                              </p>
                              <p className="mt-1 text-sm leading-6 text-slate-600">{correction.reason}</p>

                              {correction.reviewNote && (
                                <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-slate-600">
                                  <strong className="text-slate-800">Reviewer note:</strong>{" "}
                                  {correction.reviewNote}
                                </p>
                              )}

                              {review.isError && (
                                <p className="mt-3 text-sm text-rose-600">
                                  {review.error instanceof ApiError
                                    ? review.error.message
                                    : "Unable to review the request."}
                                </p>
                              )}

                              {canEditAttendance &&
                                !isOwn &&
                                correction.status === "pending" &&
                                correctionId &&
                                !employee.impersonatedBy && (
                                  <div className="mt-4 flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-end">
                                    <label className="grid flex-1 gap-1 text-xs font-medium text-slate-700">
                                      Review note (optional)
                                      <input
                                        type="text"
                                        maxLength={1000}
                                        value={noteValue}
                                        onChange={(event) =>
                                          setReviewNoteById((prev) => ({
                                            ...prev,
                                            [correctionId]: event.target.value,
                                          }))
                                        }
                                        placeholder="Add note for employee"
                                        className="min-h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900"
                                      />
                                    </label>
                                    <div className="flex gap-2">
                                      <Button
                                        type="button"
                                        variant="secondary"
                                        className="min-h-9 px-3 text-xs text-rose-700 hover:bg-rose-50"
                                        disabled={review.isPending}
                                        onClick={() =>
                                          review.mutate({
                                            id: correctionId,
                                            status: "rejected",
                                            reviewNote: noteValue,
                                          })
                                        }
                                      >
                                        Reject
                                      </Button>
                                      <Button
                                        type="button"
                                        className="min-h-9 px-4 text-xs"
                                        disabled={review.isPending}
                                        onClick={() =>
                                          review.mutate({
                                            id: correctionId,
                                            status: "approved",
                                            reviewNote: noteValue,
                                          })
                                        }
                                      >
                                        {review.isPending ? "Saving…" : "Approve"}
                                      </Button>
                                    </div>
                                  </div>
                                )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        ) : viewMode === "calendar" ? (
          records.isLoading ? (
            <div className="grid min-h-48 place-items-center text-sm text-slate-500">Loading attendance…</div>
          ) : records.isError ? (
            <div className="grid min-h-48 place-items-center text-sm text-rose-600">Unable to load attendance records.</div>
          ) : (
            <AttendanceCalendar
              records={records.data ?? []}
              approvedLeaves={approvedLeaves}
              canViewAll={canViewAll}
            />
          )
        ) : viewMode === "chart" ? (
          records.isLoading ? (
            <div className="grid min-h-48 place-items-center text-sm text-slate-500">Loading attendance…</div>
          ) : records.isError ? (
            <div className="grid min-h-48 place-items-center text-sm text-rose-600">Unable to load attendance records.</div>
          ) : (
            <WeeklyHoursChart
              records={records.data ?? []}
              canViewAll={canViewAll}
              employees={teamEmployees.data ?? []}
              employeesLoading={teamEmployees.isLoading}
              employeesError={teamEmployees.isError}
            />
          )
        ) : (
          <>
            <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:px-5">
              <input
                type="date"
                value={fromDate}
                onChange={(event) => {
                  setFromDate(event.target.value);
                  setPage(1);
                }}
                aria-label="From date"
                className="min-h-10 rounded-xl border border-slate-200 px-3 text-xs text-slate-700"
              />
              <input
                type="date"
                value={toDate}
                onChange={(event) => {
                  setToDate(event.target.value);
                  setPage(1);
                }}
                aria-label="To date"
                className="min-h-10 rounded-xl border border-slate-200 px-3 text-xs text-slate-700"
              />
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
                className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
              >
                <option value="all">All statuses</option>
                <option value="present">Present</option>
                <option value="late">Late</option>
                <option value="half-day">Half-day</option>
                <option value="absent">Absent</option>
              </select>
              {canViewAll && (
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => {
                    setSearchQuery(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Search employee…"
                  className="min-h-10 rounded-xl border border-slate-200 px-3 text-xs text-slate-700 sm:ml-auto sm:w-56"
                />
              )}
            </div>

            {records.isLoading ? (
              <div className="grid min-h-48 place-items-center text-sm text-slate-500">
                Loading attendance…
              </div>
            ) : records.isError ? (
              <div className="grid min-h-48 place-items-center text-sm text-rose-600">
                Unable to load attendance records.
              </div>
            ) : pagedRecords.length === 0 ? (
              <div className="grid min-h-48 place-items-center text-sm text-slate-500">
                No attendance records match the selected filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                    <tr>
                      {canViewAll && <th className="px-5 py-3.5">Employee</th>}
                      <th className="px-4 py-3.5">Date</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5">Clock in</th>
                      <th className="px-4 py-3.5">Clock out</th>
                      <th className="px-4 py-3.5">Break</th>
                      <th className="px-4 py-3.5">Late</th>
                      <th className="px-4 py-3.5 text-right">Net worked</th>
                      {!employee.impersonatedBy && <th className="px-5 py-3.5 text-right">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedRecords.map((record, index) => {
                      const badge = attendanceStatusBadge(record.status);
                      const isOwnRow =
                        !canViewAll ||
                        record.employeeEmail?.toLowerCase() === employee.email.toLowerCase();
                      return (
                        <tr key={`${record.date}-${record.employeeEmail ?? index}`} className="hover:bg-slate-50/70">
                          {canViewAll && (
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-2.5">
                                <Avatar name={record.employeeName || "Employee"} className="size-8 text-[11px]" />
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-slate-900">
                                    {record.employeeName || "Employee"}
                                  </p>
                                  <p className="truncate text-[11px] text-slate-400">
                                    {record.employeeDesignation || record.employeeEmail || ""}
                                  </p>
                                </div>
                              </div>
                            </td>
                          )}
                          <td className="px-4 py-3.5 font-medium text-slate-800">{formatDate(record.date)}</td>
                          <td className="px-4 py-3.5">
                            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.pill}`}>
                              <span className={`size-1.5 rounded-full ${badge.dot}`} />
                              {attendanceStatusLabel(record.status)}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 tabular-nums text-slate-800">{formatTime(record.clockIn)}</td>
                          <td className="px-4 py-3.5 tabular-nums text-slate-800">{formatTime(record.clockOut)}</td>
                          <td className="px-4 py-3.5 tabular-nums text-slate-600">
                            {record.totalBreakMinutes ? `${record.totalBreakMinutes}m` : "—"}
                          </td>
                          <td className="px-4 py-3.5 tabular-nums">
                            {record.lateMinutes > 0 ? (
                              <span className="font-semibold text-amber-700">{record.lateMinutes}m</span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums">
                            <span className="font-semibold text-slate-900">
                              {record.netWorkingMinutes ? formatHoursMinutes(record.netWorkingMinutes) : "—"}
                            </span>
                            {record.overtimeMinutes > 0 && (
                              <span className="ml-1.5 text-[11px] font-medium text-emerald-700">
                                +{record.overtimeMinutes}m OT
                              </span>
                            )}
                          </td>
                          {!employee.impersonatedBy && (
                            <td className="px-5 py-3.5 text-right">
                              {isOwnRow ? (
                                <button
                                  type="button"
                                  onClick={() => openCorrectionForDate(record.date)}
                                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-emerald-700"
                                >
                                  Correct
                                </button>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {pagedRecords.length > 0 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
                <span>
                  Page {page} of {pageCount} ({filteredRecords.length} records)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page === 1}
                    onClick={() => setPage((value) => value - 1)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    disabled={page === pageCount}
                    onClick={() => setPage((value) => value + 1)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40"
                  >
                    ›
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
