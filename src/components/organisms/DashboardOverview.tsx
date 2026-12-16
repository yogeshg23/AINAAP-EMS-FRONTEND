"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Avatar } from "@/components/atoms/Avatar";
import { Button } from "@/components/atoms/Button";
import { AttendanceClockCard } from "@/components/organisms/AttendanceClockCard";
import { TodayAttendedList } from "@/components/organisms/attendance/TodayAttendedList";
import { DashboardModule } from "@/components/organisms/dashboard-navigation/types";
import { ApiError, hrmsApi } from "@/lib/hrms-api";
import { Permission, hasPermission } from "@/lib/permissions";
import { useRemoteConfig } from "@/lib/use-remote-config";
import { AttendanceCorrectionStatus } from "@/lib/types/attendance";
import { DEFAULT_LEAVE_QUOTAS, LeaveRequestStatus, LeaveType } from "@/lib/types/leave";
import type { DashboardMetric, DashboardOverviewProps } from "./types";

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

function isWithinRange(date: string, startDate: string, endDate: string): boolean {
  const day = date.slice(0, 10);
  return startDate.slice(0, 10) <= day && endDate.slice(0, 10) >= day;
}

function addDaysIso(isoDate: string, days: number): string {
  const base = new Date(`${isoDate}T12:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

function formatShortDate(value: string): string {
  const date = new Date(`${value.slice(0, 10)}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(date);
}

function formatTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit" }).format(date);
}

function greetingForHour(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function employeeDisplayName(value: unknown): string {
  if (value && typeof value === "object" && "name" in value && typeof value.name === "string") {
    return value.name;
  }
  return "Employee";
}

export function DashboardOverview({ employee, onNavigate }: DashboardOverviewProps) {
  const queryClient = useQueryClient();
  const remoteConfig = useRemoteConfig(true);
  const attendanceModuleEnabled = remoteConfig.isModuleEnabled(DashboardModule.ATTENDANCE);
  const canViewPeople =
    remoteConfig.isModuleEnabled(DashboardModule.PEOPLE) &&
    hasPermission(employee.roles, Permission.MANAGE_EMPLOYEES);
  const canViewAllAttendance =
    attendanceModuleEnabled && hasPermission(employee.roles, Permission.ATTENDANCE_VIEW_ALL);
  const canEditAttendance =
    attendanceModuleEnabled && hasPermission(employee.roles, Permission.ATTENDANCE_EDIT);
  const canManageLeave =
    attendanceModuleEnabled && hasPermission(employee.roles, Permission.LEAVE_MANAGE);
  const canViewReports =
    remoteConfig.isModuleEnabled(DashboardModule.REPORTS) &&
    hasPermission(employee.roles, Permission.REPORTS_VIEW_OWN);
  const canManageShifts =
    remoteConfig.isModuleEnabled(DashboardModule.SHIFTS) &&
    hasPermission(employee.roles, Permission.MANAGE_SHIFTS);
  const canViewSettings = hasPermission(employee.roles, Permission.COMPANY_SETTINGS_VIEW);
  const isImpersonated = Boolean(employee.impersonatedBy);

  const todayKey = getCompanyToday();
  const currentMonth = todayKey.slice(0, 7);
  const currentYear = Number(todayKey.slice(0, 4));
  const nextWeekKey = addDaysIso(todayKey, 7);

  const people = useQuery({
    queryKey: ["employees", "dashboard-summary"],
    queryFn: hrmsApi.activeEmployees,
    enabled: canViewPeople,
  });

  const attendance = useQuery({
    queryKey: ["attendance", canViewAllAttendance ? "directory" : "mine"],
    queryFn: canViewAllAttendance ? hrmsApi.attendanceList : hrmsApi.attendanceMine,
  });

  const leaveRequests = useQuery({
    queryKey: ["leave-requests", canManageLeave ? "all" : employee.uid],
    queryFn: hrmsApi.leaveRequests,
  });

  const leaveBalances = useQuery({
    queryKey: ["leave-balances", "mine", employee.uid, currentYear],
    queryFn: () => hrmsApi.leaveBalances(currentYear),
  });

  const corrections = useQuery({
    queryKey: ["attendance", "corrections", canViewAllAttendance ? "all" : "mine"],
    queryFn: canViewAllAttendance ? hrmsApi.attendanceCorrections : hrmsApi.attendanceCorrectionsMine,
  });

  const reportsQuery = useQuery({
    queryKey: ["reports", "overview", employee.uid, currentMonth, currentYear],
    queryFn: () => hrmsApi.reportsOverview({ month: currentMonth, year: currentYear }),
    enabled: canViewReports,
  });

  const myIndividualQuery = useQuery({
    queryKey: ["reports", "employee", employee.uid, currentMonth, currentYear],
    queryFn: () => hrmsApi.individualEmployeeReport(employee.uid, { month: currentMonth, year: currentYear }),
    enabled: canViewReports,
  });

  const reviewLeave = useMutation({
    mutationFn: ({ id, status }: { id: string; status: LeaveRequestStatus.APPROVED | LeaveRequestStatus.REJECTED }) =>
      hrmsApi.reviewLeaveRequest(id, status),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["leave-requests"] });
      await queryClient.invalidateQueries({ queryKey: ["leave-balances"] });
      await queryClient.invalidateQueries({ queryKey: ["reports"] });
    },
  });

  const reviewCorrection = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "approved" | "rejected" }) =>
      hrmsApi.reviewAttendanceCorrection(id, status),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["attendance"] });
      await queryClient.invalidateQueries({ queryKey: ["reports"] });
    },
  });

  const attendanceRecords = useMemo(() => attendance.data ?? [], [attendance.data]);
  const todayRecords = useMemo(
    () => attendanceRecords.filter((record) => record.date.slice(0, 10) === todayKey),
    [attendanceRecords, todayKey],
  );
  const clockedInToday = useMemo(
    () => todayRecords.filter((record) => Boolean(record.clockIn)),
    [todayRecords],
  );
  const personalMonthDays = useMemo(
    () =>
      new Set(
        attendanceRecords
          .filter((record) => record.date.startsWith(currentMonth) && Boolean(record.clockIn))
          .map((record) => record.date.slice(0, 10)),
      ),
    [attendanceRecords, currentMonth],
  );

  const leaveData = useMemo(() => leaveRequests.data ?? [], [leaveRequests.data]);
  const todayApprovedLeaves = useMemo(
    () =>
      leaveData.filter(
        (request) =>
          request.status === LeaveRequestStatus.APPROVED &&
          isWithinRange(todayKey, request.startDate, request.endDate),
      ),
    [leaveData, todayKey],
  );
  const upcomingApprovedLeaves = useMemo(
    () =>
      leaveData
        .filter(
          (request) =>
            request.status === LeaveRequestStatus.APPROVED &&
            request.startDate.slice(0, 10) > todayKey &&
            request.startDate.slice(0, 10) <= nextWeekKey,
        )
        .slice(0, 5),
    [leaveData, nextWeekKey, todayKey],
  );
  const employeesOnLeaveToday = useMemo(
    () =>
      new Set(
        todayApprovedLeaves.map((request) =>
          typeof request.employeeId === "string"
            ? request.employeeId
            : request.employeeId.uid ?? request.employeeId.email ?? request.employeeId.name,
        ),
      ),
    [todayApprovedLeaves],
  );

  const pendingLeaveList = useMemo(
    () =>
      leaveData.filter(
        (request) =>
          request.status === LeaveRequestStatus.PENDING &&
          (typeof request.employeeId !== "object" || request.employeeId.uid !== employee.uid),
      ),
    [employee.uid, leaveData],
  );
  const pendingCorrectionList = useMemo(
    () =>
      (corrections.data ?? []).filter(
        (item) =>
          item.status === AttendanceCorrectionStatus.PENDING &&
          item.employeeUid !== employee.uid,
      ),
    [corrections.data, employee.uid],
  );

  const pendingLeaveCount = leaveData.filter((r) => r.status === LeaveRequestStatus.PENDING).length;
  const pendingCorrectionCount = (corrections.data ?? []).filter(
    (r) => r.status === AttendanceCorrectionStatus.PENDING,
  ).length;
  const openRequestCount = pendingLeaveCount + pendingCorrectionCount;

  const coreAvailableDays = useMemo(() => {
    const balances = leaveBalances.data?.balances ?? [];
    if (!balances.length) return null;
    return balances
      .filter((b) => b.leaveType === LeaveType.ANNUAL || b.leaveType === LeaveType.SICK)
      .reduce((sum, b) => sum + b.availableDays, 0);
  }, [leaveBalances.data]);

  const recent7Days = useMemo(() => {
    const startKey = addDaysIso(todayKey, -6);
    const trend = reportsQuery.data?.dailyTrend ?? [];
    return trend.filter((item) => item.date >= startKey && item.date <= todayKey);
  }, [reportsQuery.data, todayKey]);

  const maxPulseCount = useMemo(
    () =>
      Math.max(
        1,
        ...recent7Days.map((day) => day.present + day.late + day.halfDay + day.onLeave),
      ),
    [recent7Days],
  );

  const metrics: DashboardMetric[] = canViewAllAttendance
    ? [
        {
          label: "Active people",
          value: people.isLoading ? "…" : people.isError ? "—" : String(people.data?.length ?? 0),
          detail: people.isError
            ? "Unable to load people"
            : `${reportsQuery.data?.attendanceSummary.punctualityRate ?? "—"}% punctuality this month`,
          icon: "♧",
          tone: "bg-emerald-50 text-emerald-700",
          module: DashboardModule.PEOPLE,
        },
        {
          label: "Present today",
          value: attendance.isLoading ? "…" : attendance.isError ? "—" : String(clockedInToday.length),
          detail:
            people.data?.length && !attendance.isLoading
              ? `${Math.round((clockedInToday.length / Math.max(1, people.data.length)) * 100)}% of active team clocked in`
              : "Employees clocked in today",
          icon: "◷",
          tone: "bg-sky-50 text-sky-700",
          module: DashboardModule.ATTENDANCE,
          attendanceTab: "attendance",
        },
        {
          label: "On leave today",
          value: leaveRequests.isLoading ? "…" : leaveRequests.isError ? "—" : String(employeesOnLeaveToday.size),
          detail: upcomingApprovedLeaves.length
            ? `${upcomingApprovedLeaves.length} upcoming in next 7 days`
            : "Approved leave today",
          icon: "▦",
          tone: "bg-violet-50 text-violet-700",
          module: DashboardModule.ATTENDANCE,
          attendanceTab: "leave",
        },
        {
          label: "Pending approvals",
          value:
            leaveRequests.isLoading || corrections.isLoading
              ? "…"
              : leaveRequests.isError || corrections.isError
                ? "—"
                : String(openRequestCount),
          detail: `${pendingLeaveCount} leave · ${pendingCorrectionCount} corrections`,
          icon: "⌁",
          tone: openRequestCount > 0 ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600",
          module: DashboardModule.ATTENDANCE,
          attendanceTab: pendingLeaveCount > 0 ? "leave" : "attendance",
        },
      ]
    : [
        {
          label: "Attendance this month",
          value: attendance.isLoading ? "…" : attendance.isError ? "—" : String(personalMonthDays.size),
          detail: myIndividualQuery.data
            ? `${myIndividualQuery.data.punctuality.punctualityRate}% punctuality · ${myIndividualQuery.data.punctuality.onTimeStreak}d streak`
            : "Days clocked in this month",
          icon: "◷",
          tone: "bg-emerald-50 text-emerald-700",
          module: DashboardModule.ATTENDANCE,
          attendanceTab: "attendance",
        },
        {
          label: "Today’s status",
          value: attendance.isLoading
            ? "…"
            : attendance.isError
              ? "—"
              : todayRecords[0]?.clockOut
                ? "Clocked out"
                : clockedInToday.length
                  ? "Clocked in"
                  : "Not clocked in",
          detail: todayRecords[0]?.clockIn
            ? `Started at ${formatTime(todayRecords[0].clockIn)}`
            : "Use clock card below to start",
          icon: "◔",
          tone: "bg-sky-50 text-sky-700",
          module: DashboardModule.ATTENDANCE,
          attendanceTab: "attendance",
        },
        {
          label: "Leave available",
          value: leaveBalances.isLoading
            ? "…"
            : coreAvailableDays !== null
              ? `${coreAvailableDays}d`
              : "—",
          detail: "Annual (18d) + Sick (12d) remaining",
          icon: "▦",
          tone: "bg-violet-50 text-violet-700",
          module: DashboardModule.ATTENDANCE,
          attendanceTab: "leave",
        },
        {
          label: "Active projects",
          value: myIndividualQuery.isLoading
            ? "…"
            : String(myIndividualQuery.data?.projectTimeline.summary.inProgress ?? 0),
          detail: myIndividualQuery.data
            ? `${myIndividualQuery.data.projectTimeline.summary.averageProgress}% avg completion · ${openRequestCount} open req`
            : `${openRequestCount} open requests`,
          icon: "⌁",
          tone: "bg-amber-50 text-amber-700",
          module: DashboardModule.REPORTS,
        },
      ];

  const firstName = employee.name.trim().split(/\s+/)[0] || "there";
  const todayLabel = new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());

  const actionError = reviewLeave.error || reviewCorrection.error;

  function navigate(module?: DashboardModule, attendanceTab?: "attendance" | "leave") {
    if (!module || !onNavigate || !remoteConfig.isModuleEnabled(module)) return;
    onNavigate(module, attendanceTab ? { attendanceTab } : undefined);
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-9 sm:px-8 lg:px-10 lg:py-12">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-slate-500">
            <span className="size-2 rounded-full bg-emerald-500" />
            {todayLabel}
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
            {greetingForHour()},{" "}
            <span className="font-serif font-normal italic text-emerald-700">{firstName}.</span>
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            {canViewAllAttendance
              ? "Live attendance pulse, pending approvals, and team leave coverage at a glance."
              : "Your workday check-in, leave balances, punctuality, and active project milestones."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onNavigate && (
            <>
              {attendanceModuleEnabled && (
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-10 px-4 text-xs"
                  onClick={() => navigate(DashboardModule.ATTENDANCE, "leave")}
                >
                  Request leave
                </Button>
              )}
              {canViewReports && (
                <Button
                  type="button"
                  className="min-h-10 px-4 text-xs"
                  onClick={() => navigate(DashboardModule.REPORTS)}
                >
                  View reports →
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Workspace summary">
        {metrics
          .filter((metric) => !metric.module || remoteConfig.isModuleEnabled(metric.module))
          .map((metric) => (
          <button
            key={metric.label}
            type="button"
            onClick={() => navigate(metric.module, metric.attendanceTab)}
            className="group rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-sm shadow-slate-200/40 transition hover:border-emerald-300 hover:shadow-md"
          >
            <div className="flex items-start justify-between">
              <span className="text-sm font-medium text-slate-500 group-hover:text-slate-800">
                {metric.label}
              </span>
              <span
                className={`grid size-10 place-items-center rounded-xl text-lg ${metric.tone}`}
                aria-hidden="true"
              >
                {metric.icon}
              </span>
            </div>
            <p className="mt-4 text-3xl font-semibold tracking-tight tabular-nums text-slate-900">
              {metric.value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{metric.detail}</p>
          </button>
        ))}
      </section>

      <section className="mt-6">
        {canViewAllAttendance ? (
          <div className="grid gap-5 lg:grid-cols-2">
            <AttendanceClockCard />
            <TodayAttendedList />
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            <AttendanceClockCard />
            <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm shadow-slate-200/40 sm:p-7">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold tracking-[0.16em] text-emerald-700">
                    MY LEAVE ALLOWANCE
                  </p>
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => navigate(DashboardModule.ATTENDANCE, "leave")}
                      className="text-xs font-semibold text-emerald-700 hover:text-emerald-900"
                    >
                      Manage leave →
                    </button>
                  )}
                </div>
                <h2 className="mt-2 text-lg font-semibold text-slate-900">
                  {currentYear} paid balance
                </h2>

                <div className="mt-5 space-y-4">
                  {[LeaveType.ANNUAL, LeaveType.SICK].map((type) => {
                    const item = leaveBalances.data?.balances.find((b) => b.leaveType === type);
                    const label = item?.label ?? DEFAULT_LEAVE_QUOTAS[type].label;
                    const allocated = item?.allocatedDays ?? DEFAULT_LEAVE_QUOTAS[type].days;
                    const available = item?.availableDays ?? allocated;
                    const used = item?.usedDays ?? 0;
                    const pct = allocated > 0 ? Math.min(100, (used / allocated) * 100) : 0;
                    return (
                      <div key={type}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800">{label}</span>
                          <span className="tabular-nums text-slate-600">
                            <strong className="text-emerald-700">{available}d</strong> available / {allocated}d
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              type === LeaveType.ANNUAL ? "bg-emerald-600" : "bg-sky-600"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f5f8f6] px-4 py-3 text-xs text-slate-600">
                <span>Special policies (Mourning 13d, Paternal 15d, Unpaid 30d)</span>
                <span className="font-semibold text-slate-800">Available on request</span>
              </div>
            </article>
          </div>
        )}
      </section>

      <section className="mt-6 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <article className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm shadow-slate-200/40 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-slate-900">
                  7-day attendance & leave pulse
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Daily on-time, late/half-day, and approved leave snapshot.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 text-[11px] font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-sm bg-emerald-500" /> Present
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-sm bg-amber-400" /> Late/Half
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-sm bg-violet-500" /> Leave
                </span>
              </div>
            </div>

            {reportsQuery.isLoading ? (
              <div className="mt-6 grid h-40 place-items-center text-xs text-slate-400">
                Loading 7-day trend…
              </div>
            ) : recent7Days.length === 0 ? (
              <div className="mt-6 grid h-40 place-items-center rounded-xl bg-slate-50 text-xs text-slate-500">
                No attendance trend data recorded for the past 7 days yet.
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-7 gap-2">
                {recent7Days.map((day) => {
                  const lateCombined = day.late + day.halfDay;
                  const presentPct = (day.present / maxPulseCount) * 100;
                  const latePct = (lateCombined / maxPulseCount) * 100;
                  const leavePct = (day.onLeave / maxPulseCount) * 100;
                  return (
                    <div
                      key={day.date}
                      title={`${day.date}: ${day.present} present, ${lateCombined} late/half-day, ${day.onLeave} on leave (${day.workedHours}h)`}
                      className="flex flex-col items-center text-center"
                    >
                      <span className="text-[10px] font-semibold tabular-nums text-slate-500">
                        {day.workedHours}h
                      </span>
                      <div className="mt-2 flex h-28 w-full max-w-10 flex-col-reverse overflow-hidden rounded-lg bg-slate-50 p-1">
                        {presentPct > 0 && (
                          <div className="w-full rounded-sm bg-emerald-500" style={{ height: `${presentPct}%` }} />
                        )}
                        {latePct > 0 && (
                          <div className="w-full rounded-sm bg-amber-400" style={{ height: `${latePct}%` }} />
                        )}
                        {leavePct > 0 && (
                          <div className="w-full rounded-sm bg-violet-500" style={{ height: `${leavePct}%` }} />
                        )}
                      </div>
                      <span className="mt-2 text-[11px] font-semibold text-slate-700">
                        {formatShortDate(day.date)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </article>

          {canViewAllAttendance ? (
            <article className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm shadow-slate-200/40 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-semibold text-slate-900">Actionable approval inbox</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Approve or reject pending leave and attendance correction requests directly.
                  </p>
                </div>
                <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                  {pendingLeaveList.length + pendingCorrectionList.length} actionable
                </span>
              </div>

              {actionError && (
                <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {actionError instanceof ApiError ? actionError.message : "Unable to review request."}
                </p>
              )}

              {pendingLeaveList.length === 0 && pendingCorrectionList.length === 0 ? (
                <div className="mt-5 rounded-2xl bg-[#f5f8f6] px-4 py-7 text-center">
                  <p className="text-sm font-semibold text-slate-800">All caught up</p>
                  <p className="mt-1 text-xs text-slate-500">
                    No pending employee leave or attendance correction requests right now.
                  </p>
                </div>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {pendingLeaveList.slice(0, 4).map((req) => (
                    <div key={req._id} className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {employeeDisplayName(req.employeeId)}
                          </span>
                          <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold capitalize text-violet-700">
                            {req.leaveType} · {req.totalDays ?? 1}d{req.isHalfDay ? " (Half)" : ""}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {formatShortDate(req.startDate)} – {formatShortDate(req.endDate)} · {req.reason}
                        </p>
                      </div>
                      {!isImpersonated && canManageLeave && (
                        <div className="flex shrink-0 gap-2">
                          <Button
                            type="button"
                            variant="secondary"
                            className="min-h-8 px-3 text-xs text-rose-700 hover:bg-rose-50"
                            disabled={reviewLeave.isPending}
                            onClick={() =>
                              reviewLeave.mutate({ id: req._id, status: LeaveRequestStatus.REJECTED })
                            }
                          >
                            Reject
                          </Button>
                          <Button
                            type="button"
                            className="min-h-8 px-3 text-xs"
                            disabled={reviewLeave.isPending}
                            onClick={() =>
                              reviewLeave.mutate({ id: req._id, status: LeaveRequestStatus.APPROVED })
                            }
                          >
                            Approve
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}

                  {pendingCorrectionList.slice(0, 3).map((corr, idx) => (
                    <div
                      key={corr._id ?? `corr-${idx}`}
                      className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {corr.employeeName || "Employee"}
                          </span>
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            Correction · {corr.date ? formatShortDate(corr.date) : "—"}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {corr.requestedClockIn ? `In ${formatTime(corr.requestedClockIn)} ` : ""}
                          {corr.requestedClockOut ? `Out ${formatTime(corr.requestedClockOut)} · ` : ""}
                          {corr.reason}
                        </p>
                      </div>
                      {!isImpersonated && canEditAttendance && corr._id && (() => {
                        const corrId = corr._id;
                        return (
                          <div className="flex shrink-0 gap-2">
                            <Button
                              type="button"
                              variant="secondary"
                              className="min-h-8 px-3 text-xs text-rose-700 hover:bg-rose-50"
                              disabled={reviewCorrection.isPending}
                              onClick={() =>
                                reviewCorrection.mutate({ id: corrId, status: "rejected" })
                              }
                            >
                              Reject
                            </Button>
                            <Button
                              type="button"
                              className="min-h-8 px-3 text-xs"
                              disabled={reviewCorrection.isPending}
                              onClick={() =>
                                reviewCorrection.mutate({ id: corrId, status: "approved" })
                              }
                            >
                              Approve
                            </Button>
                          </div>
                        );
                      })()}
                    </div>
                  ))}
                </div>
              )}
            </article>
          ) : (
            <article className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm shadow-slate-200/40 sm:p-7">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-semibold text-slate-900">My project timeline</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Active milestones and target delivery dates.
                  </p>
                </div>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => navigate(DashboardModule.REPORTS)}
                    className="text-xs font-semibold text-emerald-700 hover:text-emerald-900"
                  >
                    Open full report →
                  </button>
                )}
              </div>

              {!myIndividualQuery.data?.projectTimeline.items.length ? (
                <div className="mt-5 rounded-2xl bg-[#f5f8f6] px-4 py-6 text-center text-xs text-slate-500">
                  No project milestones assigned yet. Visit Reports to track project timelines.
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {myIndividualQuery.data.projectTimeline.items.slice(0, 4).map((proj) => (
                    <div key={proj._id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900">{proj.projectName}</span>
                        <span className="tabular-nums font-semibold text-emerald-700">
                          {proj.progressPercent}%
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-emerald-600"
                          style={{ width: `${proj.progressPercent}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        {proj.role} · Due {formatShortDate(proj.dueDate)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </article>
          )}
        </div>

        <div className="space-y-5">
          {canViewAllAttendance && (
            <article className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm shadow-slate-200/40">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold text-slate-900">Leave radar</h2>
                <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-700">
                  {todayApprovedLeaves.length} out today
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">Approved absences today and next 7 days.</p>

              {todayApprovedLeaves.length === 0 && upcomingApprovedLeaves.length === 0 ? (
                <p className="mt-4 rounded-xl bg-slate-50 px-3.5 py-5 text-center text-xs text-slate-500">
                  Full team available over the next 7 days.
                </p>
              ) : (
                <ul className="mt-4 space-y-2.5 text-xs">
                  {todayApprovedLeaves.map((leave) => (
                    <li
                      key={leave._id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-violet-50/60 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {employeeDisplayName(leave.employeeId)}
                        </p>
                        <p className="text-[11px] capitalize text-violet-800">
                          Out today · {leave.leaveType}{leave.isHalfDay ? " (0.5d)" : ""}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] font-medium text-slate-500">
                        Until {formatShortDate(leave.endDate)}
                      </span>
                    </li>
                  ))}
                  {upcomingApprovedLeaves.map((leave) => (
                    <li
                      key={leave._id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {employeeDisplayName(leave.employeeId)}
                        </p>
                        <p className="text-[11px] capitalize text-slate-500">
                          Upcoming · {leave.leaveType} ({leave.totalDays ?? 1}d)
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] font-medium text-slate-600">
                        {formatShortDate(leave.startDate)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          )}

          <aside className="rounded-2xl bg-[#102c28] p-6 text-white shadow-sm sm:p-7">
            <span className="text-xs font-semibold tracking-[0.15em] text-emerald-300">
              YOUR PROFILE & LAUNCHPAD
            </span>
            <div className="mt-5 flex items-center gap-4">
              <Avatar
                name={employee.name}
                photoUrl={employee.photoUrl}
                className="size-12 ring-[#102c28]"
              />
              <div className="min-w-0">
                <p className="truncate font-semibold">{employee.name}</p>
                <p className="mt-0.5 truncate text-sm text-slate-300">
                  {employee.designation || "Team member"}
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 border-t border-white/10 pt-4 text-xs">
              <div>
                <p className="text-slate-400">WORK EMAIL</p>
                <p className="mt-0.5 break-all text-sm">{employee.email}</p>
              </div>
              {employee.employeeCode && (
                <div>
                  <p className="text-slate-400">EMPLOYEE ID</p>
                  <p className="mt-0.5 text-sm">{employee.employeeCode}</p>
                </div>
              )}
            </div>

            {onNavigate && (
              <div className="mt-5 grid grid-cols-2 gap-2 border-t border-white/10 pt-4 text-xs font-semibold">
                {attendanceModuleEnabled && (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate(DashboardModule.ATTENDANCE, "attendance")}
                      className="rounded-xl bg-white/10 px-3 py-2 text-left transition hover:bg-white/20"
                    >
                      Attendance →
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(DashboardModule.ATTENDANCE, "leave")}
                      className="rounded-xl bg-white/10 px-3 py-2 text-left transition hover:bg-white/20"
                    >
                      Leave →
                    </button>
                  </>
                )}
                {canViewPeople && (
                  <button
                    type="button"
                    onClick={() => navigate(DashboardModule.PEOPLE)}
                    className="rounded-xl bg-white/10 px-3 py-2 text-left transition hover:bg-white/20"
                  >
                    People →
                  </button>
                )}
                {canViewReports && (
                  <button
                    type="button"
                    onClick={() => navigate(DashboardModule.REPORTS)}
                    className="rounded-xl bg-white/10 px-3 py-2 text-left transition hover:bg-white/20"
                  >
                    Reports →
                  </button>
                )}
                {canManageShifts && (
                  <button
                    type="button"
                    onClick={() => navigate(DashboardModule.SHIFTS)}
                    className="rounded-xl bg-white/10 px-3 py-2 text-left transition hover:bg-white/20"
                  >
                    Shifts →
                  </button>
                )}
                {canViewSettings && (
                  <button
                    type="button"
                    onClick={() => navigate(DashboardModule.COMPANY_SETTINGS)}
                    className="rounded-xl bg-white/10 px-3 py-2 text-left transition hover:bg-white/20"
                  >
                    Settings →
                  </button>
                )}
              </div>
            )}
          </aside>
        </div>
      </section>

      <footer className="mt-8 flex flex-wrap justify-between gap-2 text-xs text-slate-400">
        <span>People, thoughtfully.</span>
        <span>© 2026 Ainaap</span>
      </footer>
    </div>
  );
}
