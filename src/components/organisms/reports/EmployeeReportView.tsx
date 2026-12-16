"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Avatar } from "@/components/atoms/Avatar";
import { Button } from "@/components/atoms/Button";
import { ApiError, hrmsApi } from "@/lib/hrms-api";
import { RemoteConfigKey } from "@/lib/types/remote-config";
import { useRemoteConfig } from "@/lib/use-remote-config";
import {
  ProjectTimelineStatus,
  type CreateProjectTimelineInput,
  type ProjectTimelineItem,
  type ReportEmployeeRow,
} from "@/lib/types/reports";

function formatHours(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0 && mins === 0) return "0h";
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

function formatClockTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit" }).format(date);
}

function displayDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

function projectStatusStyle(status: ProjectTimelineStatus, isOverdue: boolean): { badge: string; bar: string; label: string } {
  if (status === ProjectTimelineStatus.COMPLETED) {
    return { badge: "bg-emerald-50 text-emerald-700", bar: "bg-emerald-600", label: "Completed" };
  }
  if (status === ProjectTimelineStatus.DELAYED || isOverdue) {
    return { badge: "bg-rose-50 text-rose-700", bar: "bg-rose-500", label: isOverdue && status !== ProjectTimelineStatus.DELAYED ? "Overdue" : "Delayed" };
  }
  if (status === ProjectTimelineStatus.IN_PROGRESS) {
    return { badge: "bg-sky-50 text-sky-700", bar: "bg-sky-600", label: "In progress" };
  }
  if (status === ProjectTimelineStatus.ON_HOLD) {
    return { badge: "bg-amber-50 text-amber-800", bar: "bg-amber-500", label: "On hold" };
  }
  return { badge: "bg-slate-100 text-slate-700", bar: "bg-slate-500", label: "Planned" };
}

function attendanceStatusBadge(status: string): string {
  if (status === "present") return "bg-emerald-50 text-emerald-700";
  if (status === "late") return "bg-amber-50 text-amber-800";
  if (status === "half-day") return "bg-orange-50 text-orange-700";
  if (status === "on-leave") return "bg-violet-50 text-violet-700";
  return "bg-slate-100 text-slate-600";
}

function ProjectTimelineModal({
  employeeUid,
  employeeName,
  editing,
  isSubmitting,
  errorMessage,
  onSubmit,
  onClose,
}: {
  employeeUid: string;
  employeeName: string;
  editing: ProjectTimelineItem | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onSubmit: (input: CreateProjectTimelineInput) => void;
  onClose: () => void;
}) {
  const [projectName, setProjectName] = useState(editing?.projectName ?? "");
  const [role, setRole] = useState(editing?.role ?? "Contributor");
  const [status, setStatus] = useState<ProjectTimelineStatus>(
    editing?.status ?? ProjectTimelineStatus.IN_PROGRESS,
  );
  const [startDate, setStartDate] = useState(editing ? editing.startDate.slice(0, 10) : "");
  const [dueDate, setDueDate] = useState(editing ? editing.dueDate.slice(0, 10) : "");
  const [progressPercent, setProgressPercent] = useState(String(editing?.progressPercent ?? 25));
  const [notes, setNotes] = useState(editing?.notes ?? "");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedNotes = notes.trim();
    onSubmit({
      employeeUid,
      projectName: projectName.trim(),
      role: role.trim() || "Contributor",
      status,
      startDate,
      dueDate,
      progressPercent: Number(progressPercent),
      ...(trimmedNotes ? { notes: trimmedNotes } : {}),
    });
  }

  return (
    <div
      className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-modal-title"
        className="my-auto w-full max-w-xl rounded-3xl border border-white/70 bg-white p-6 shadow-2xl shadow-slate-950/20 sm:p-8"
      >
        <header className="flex items-start justify-between gap-4">
          <div>
            <span className="text-xs font-semibold tracking-[0.16em] text-emerald-700">
              PROJECT TIMELINE
            </span>
            <h3 id="project-modal-title" className="mt-2 text-xl font-semibold text-slate-950">
              {editing ? "Edit project milestone" : `Assign project for ${employeeName}`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project modal"
            className="grid size-9 place-items-center rounded-full text-xl text-slate-500 hover:bg-slate-100"
          >
            ×
          </button>
        </header>

        <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
          <label className="grid gap-1.5 text-sm font-medium text-slate-700">
            Project / milestone name
            <input
              type="text"
              required
              maxLength={140}
              value={projectName}
              onChange={(event) => setProjectName(event.target.value)}
              placeholder="e.g. Payroll Integration Sprint"
              className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Role
              <input
                type="text"
                maxLength={100}
                value={role}
                onChange={(event) => setRole(event.target.value)}
                placeholder="Lead Developer"
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Status
              <select
                value={status}
                onChange={(event) => {
                  const next = event.target.value as ProjectTimelineStatus;
                  setStatus(next);
                  if (next === ProjectTimelineStatus.COMPLETED) setProgressPercent("100");
                }}
                className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                <option value={ProjectTimelineStatus.PLANNED}>Planned</option>
                <option value={ProjectTimelineStatus.IN_PROGRESS}>In progress</option>
                <option value={ProjectTimelineStatus.COMPLETED}>Completed</option>
                <option value={ProjectTimelineStatus.DELAYED}>Delayed</option>
                <option value={ProjectTimelineStatus.ON_HOLD}>On hold</option>
              </select>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Start date
              <input
                type="date"
                required
                value={startDate}
                onChange={(event) => {
                  setStartDate(event.target.value);
                  if (dueDate && event.target.value > dueDate) setDueDate(event.target.value);
                }}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Due date
              <input
                type="date"
                required
                min={startDate || undefined}
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Progress ({progressPercent}%)
              <input
                type="number"
                min={0}
                max={100}
                required
                value={progressPercent}
                onChange={(event) => setProgressPercent(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
              />
            </label>
          </div>

          <label className="grid gap-1.5 text-sm font-medium text-slate-700">
            Delivery notes (optional)
            <textarea
              rows={2}
              maxLength={1000}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Milestones, blockers, or key deliverables"
              className="resize-y rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </label>

          {errorMessage && (
            <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
              {errorMessage}
            </p>
          )}

          <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="secondary" disabled={isSubmitting} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : editing ? "Save changes" : "Add project"}
            </Button>
          </footer>
        </form>
      </section>
    </div>
  );
}

export function EmployeeReportView({
  selectedUid,
  onSelectUid,
  availableEmployees,
  canSelectAnyEmployee,
  isImpersonated,
  month,
  year,
}: {
  selectedUid: string;
  onSelectUid: (uid: string) => void;
  availableEmployees: ReportEmployeeRow[];
  canSelectAnyEmployee: boolean;
  isImpersonated: boolean;
  month: string;
  year: number;
}) {
  const queryClient = useQueryClient();
  const remoteConfig = useRemoteConfig(true);
  const recognitionEnabled = remoteConfig.getBoolean(RemoteConfigKey.REPORTS_RECOGNITION_ENABLED, true);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectTimelineItem | null>(null);
  const [projectModalKey, setProjectModalKey] = useState(0);
  const [copiedPraiseCategory, setCopiedPraiseCategory] = useState<string | null>(null);

  async function copyPraiseText(category: string, text: string) {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedPraiseCategory(category);
      window.setTimeout(() => setCopiedPraiseCategory(null), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  }

  const reportQuery = useQuery({
    queryKey: ["reports", "employee", selectedUid, month, year],
    queryFn: () => hrmsApi.individualEmployeeReport(selectedUid, { month, year }),
  });

  const refreshReport = async () => {
    await queryClient.invalidateQueries({ queryKey: ["reports"] });
  };

  const createProject = useMutation({
    mutationFn: hrmsApi.createProjectTimeline,
    onSuccess: async () => {
      setIsProjectModalOpen(false);
      setEditingProject(null);
      await refreshReport();
    },
  });

  const updateProject = useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<CreateProjectTimelineInput> }) =>
      hrmsApi.updateProjectTimeline(id, input),
    onSuccess: async () => {
      setIsProjectModalOpen(false);
      setEditingProject(null);
      await refreshReport();
    },
  });

  const deleteProject = useMutation({
    mutationFn: hrmsApi.deleteProjectTimeline,
    onSuccess: refreshReport,
  });

  function openAddProject() {
    setEditingProject(null);
    setProjectModalKey((k) => k + 1);
    createProject.reset();
    updateProject.reset();
    setIsProjectModalOpen(true);
  }

  function openEditProject(item: ProjectTimelineItem) {
    setEditingProject(item);
    setProjectModalKey((k) => k + 1);
    createProject.reset();
    updateProject.reset();
    setIsProjectModalOpen(true);
  }

  const data = reportQuery.data;
  const projectError = createProject.error || updateProject.error || deleteProject.error;

  return (
    <div className="mt-6 space-y-6">
      {canSelectAnyEmployee && availableEmployees.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-sm">
          <div>
            <p className="text-xs font-semibold text-slate-800">Selected employee</p>
            <p className="text-[11px] text-slate-500">
              Inspect attendance punctuality, daily logs, leave balances, and project timelines.
            </p>
          </div>
          <select
            aria-label="Select employee for individual report"
            value={selectedUid}
            onChange={(event) => onSelectUid(event.target.value)}
            className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900"
          >
            {availableEmployees.map((emp) => (
              <option key={emp.uid} value={emp.uid}>
                {emp.name} {emp.employeeCode ? `(${emp.employeeCode})` : ""}
              </option>
            ))}
          </select>
        </div>
      )}

      {reportQuery.isLoading ? (
        <div className="grid min-h-60 place-items-center rounded-2xl border border-slate-200/80 bg-white text-sm text-slate-500">
          Loading individual employee report…
        </div>
      ) : reportQuery.isError ? (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {reportQuery.error instanceof ApiError
            ? reportQuery.error.message
            : "Unable to load individual employee report."}
        </p>
      ) : !data ? null : (
        <>
          <div className="rounded-3xl bg-[#102c28] p-6 text-white shadow-sm sm:p-7">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div className="flex items-center gap-4">
                <Avatar
                  name={data.employee.name}
                  photoUrl={data.employee.photoUrl}
                  className="size-14 ring-[#102c28]"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-semibold sm:text-2xl">{data.employee.name}</h2>
                    {data.employee.employeeCode && (
                      <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-emerald-200">
                        {data.employee.employeeCode}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-sm text-slate-300">
                    {data.employee.designation || "Team member"} · {data.employee.shiftName} (
                    {data.employee.shiftSchedule})
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl bg-white/10 px-4 py-3">
                  <p className="text-[11px] font-medium text-emerald-200">Punctuality</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums">
                    {data.punctuality.punctualityRate}%
                  </p>
                  <p className="text-[11px] text-slate-300">
                    {data.punctuality.punctualityDeltaVsTeam >= 0
                      ? `+${data.punctuality.punctualityDeltaVsTeam}%`
                      : `${data.punctuality.punctualityDeltaVsTeam}%`}{" "}
                    vs team ({data.punctuality.teamAveragePunctualityRate}%)
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 px-4 py-3">
                  <p className="text-[11px] font-medium text-emerald-200">On-time streak</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums">
                    {data.punctuality.onTimeStreak}d
                  </p>
                  <p className="text-[11px] text-slate-300">
                    {data.punctuality.totalLateMinutes}m late total
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 px-4 py-3">
                  <p className="text-[11px] font-medium text-emerald-200">Worked hours</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums">
                    {formatHours(data.punctuality.totalWorkedMinutes)}
                  </p>
                  <p className="text-[11px] text-slate-300">
                    OT {formatHours(data.punctuality.totalOvertimeMinutes)}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 px-4 py-3">
                  <p className="text-[11px] font-medium text-emerald-200">Projects avg</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums">
                    {data.projectTimeline.summary.averageProgress}%
                  </p>
                  <p className="text-[11px] text-slate-300">
                    {data.projectTimeline.summary.completed}/{data.projectTimeline.summary.total} done
                  </p>
                </div>
              </div>
            </div>
          </div>

          {recognitionEnabled && data.recognition && (
            <section className="rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-white via-[#f7fbf9] to-emerald-50/60 p-5 shadow-sm sm:p-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-700">
                    Recognition &amp; Appreciation
                  </span>
                  <h3 className="mt-1 text-lg font-semibold text-slate-950">
                    {data.recognition.headline}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {data.recognition.summaryMessage}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {data.recognition.badges.map((badge) => (
                    <span
                      key={badge}
                      className="rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-semibold text-emerald-800 shadow-xs"
                    >
                      ★ {badge}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 grid gap-4 lg:grid-cols-3">
                {data.recognition.pillars.map((pillar) => {
                  const cardAccent =
                    pillar.tier === "gold"
                      ? "border-amber-200/90 bg-gradient-to-b from-amber-50/70 to-white"
                      : pillar.tier === "silver"
                        ? "border-emerald-200/90 bg-white"
                        : "border-slate-200 bg-white";
                  const pillAccent =
                    pillar.tier === "gold"
                      ? "bg-amber-100 text-amber-900"
                      : pillar.tier === "silver"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-700";

                  return (
                    <article
                      key={pillar.category}
                      className={`flex flex-col justify-between rounded-2xl border p-4 shadow-xs ${cardAccent}`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${pillAccent}`}>
                            {pillar.badgeTitle}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">
                            {pillar.metricLabel}
                          </span>
                        </div>
                        <h4 className="mt-2.5 text-sm font-semibold text-slate-900">
                          {pillar.title}
                        </h4>
                        <p className="mt-1.5 text-xs leading-5 text-slate-600">
                          “{pillar.praiseText}”
                        </p>
                      </div>

                      <div className="mt-3 flex justify-end border-t border-slate-100 pt-2.5">
                        <button
                          type="button"
                          onClick={() => void copyPraiseText(pillar.category, pillar.praiseText)}
                          className="rounded-lg bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-800"
                        >
                          {copiedPraiseCategory === pillar.category ? "Copied note ✓" : "Copy praise note"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    6-month punctuality & hours trend
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Monthly on-time percentage compared to worked hours.
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                  Team avg: {data.punctuality.teamAveragePunctualityRate}%
                </span>
              </div>

              <div className="mt-6 grid grid-cols-6 gap-2 sm:gap-3">
                {data.punctuality.monthlyTrend.map((point) => {
                  const barTone =
                    point.punctualityRate >= 85
                      ? "bg-emerald-500"
                      : point.punctualityRate >= 60
                        ? "bg-amber-400"
                        : "bg-rose-500";
                  return (
                    <div key={point.month} className="flex flex-col items-center text-center">
                      <span className="text-xs font-semibold tabular-nums text-slate-800">
                        {point.punctualityRate}%
                      </span>
                      <div className="mt-2 flex h-32 w-full max-w-10 items-end rounded-lg bg-slate-50 p-1">
                        <div
                          className={`w-full rounded-md transition-[height] ${barTone}`}
                          style={{ height: `${Math.max(8, point.punctualityRate)}%` }}
                          title={`${point.monthLabel}: ${point.punctualityRate}% on-time, ${point.workedHours}h worked, ${point.lateMinutes}m late`}
                        />
                      </div>
                      <span className="mt-2 text-[11px] font-semibold text-slate-700">
                        {point.monthLabel}
                      </span>
                      <span className="text-[10px] tabular-nums text-slate-400">
                        {point.workedHours}h
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
              <h3 className="text-base font-semibold text-slate-900">
                Leave entitlement snapshot ({data.leave.year})
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Remaining vs allocated days across categories.
              </p>

              <div className="mt-4 space-y-3">
                {data.leave.balances.map((bal) => {
                  const pct =
                    bal.allocatedDays > 0
                      ? Math.min(100, (bal.usedDays / bal.allocatedDays) * 100)
                      : 0;
                  return (
                    <div key={bal.leaveType}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">{bal.label}</span>
                        <span className="tabular-nums text-slate-600">
                          <strong className="text-emerald-700">{bal.availableDays}d</strong> left of{" "}
                          {bal.allocatedDays}d
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-600"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Project timeline</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Track assigned milestones, target due dates, completion progress, and on-time delivery.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                  On-time delivery: <strong>{data.projectTimeline.summary.onTimeRate}%</strong>
                </span>
                {!isImpersonated && (
                  <Button type="button" className="min-h-9 px-4 text-xs" onClick={openAddProject}>
                    ＋ Add project milestone
                  </Button>
                )}
              </div>
            </div>

            {projectError && (
              <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
                {projectError instanceof ApiError
                  ? projectError.message
                  : "Unable to update project timeline."}
              </p>
            )}

            {!data.projectTimeline.items.length ? (
              <div className="mt-5 rounded-2xl border border-dashed border-slate-200 p-8 text-center">
                <p className="text-sm font-semibold text-slate-800">No project milestones tracked yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Add a project timeline entry to monitor deliverables and due dates for{" "}
                  {data.employee.name}.
                </p>
                {!isImpersonated && (
                  <Button
                    type="button"
                    variant="secondary"
                    className="mt-4 min-h-9 px-4 text-xs"
                    onClick={openAddProject}
                  >
                    Add first milestone
                  </Button>
                )}
              </div>
            ) : (
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {data.projectTimeline.items.map((item) => {
                  const tone = projectStatusStyle(item.status, item.isOverdue);
                  return (
                    <article
                      key={item._id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 p-4"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h4 className="truncate font-semibold text-slate-900">
                              {item.projectName}
                            </h4>
                            <p className="mt-0.5 text-xs text-slate-500">{item.role}</p>
                          </div>
                          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone.badge}`}>
                            {tone.label}
                          </span>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                          <span>
                            {displayDate(item.startDate)} → {displayDate(item.dueDate)}
                          </span>
                          <span className="font-semibold tabular-nums text-slate-800">
                            {item.progressPercent}%
                          </span>
                        </div>

                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full transition-all ${tone.bar}`}
                            style={{ width: `${item.progressPercent}%` }}
                          />
                        </div>

                        {item.notes && (
                          <p className="mt-3 text-xs leading-5 text-slate-500">{item.notes}</p>
                        )}
                      </div>

                      {!isImpersonated && (
                        <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-3">
                          <Button
                            type="button"
                            variant="secondary"
                            className="min-h-8 px-3 text-xs"
                            onClick={() => openEditProject(item)}
                          >
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            className="min-h-8 px-3 text-xs text-rose-700 hover:bg-rose-50"
                            disabled={deleteProject.isPending}
                            onClick={() => deleteProject.mutate(item._id)}
                          >
                            Delete
                          </Button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
              <h3 className="font-semibold text-slate-900">
                Daily punctuality log ({data.period.monthLabel})
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Daily check-in/out times, late minutes, worked hours, and approved leave entries.
              </p>
            </div>
            {!data.punctuality.dailyLog.length ? (
              <p className="p-6 text-sm text-slate-500">No attendance or leave activity recorded in this month.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Clock in</th>
                      <th className="px-4 py-3">Clock out</th>
                      <th className="px-4 py-3">Late</th>
                      <th className="px-5 py-3 text-right">Worked</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.punctuality.dailyLog.map((entry) => (
                      <tr key={entry.date} className="hover:bg-slate-50/60">
                        <td className="px-5 py-3 font-medium text-slate-800">{entry.date}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${attendanceStatusBadge(
                              entry.status,
                            )}`}
                          >
                            {entry.status.replaceAll("-", " ")}
                            {entry.leaveType ? ` (${entry.leaveType}${entry.isHalfDay ? " · 0.5d" : ""})` : ""}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs tabular-nums text-slate-600">
                          {formatClockTime(entry.clockIn)}
                        </td>
                        <td className="px-4 py-3 text-xs tabular-nums text-slate-600">
                          {formatClockTime(entry.clockOut)}
                        </td>
                        <td className="px-4 py-3 text-xs tabular-nums text-slate-600">
                          {entry.lateMinutes > 0 ? (
                            <span className="font-semibold text-amber-700">{entry.lateMinutes}m</span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-5 py-3 text-right text-xs font-semibold tabular-nums text-slate-800">
                          {entry.workedMinutes > 0 ? formatHours(entry.workedMinutes) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {isProjectModalOpen && data && (
        <ProjectTimelineModal
          key={`${editingProject?._id ?? "new"}-${projectModalKey}`}
          employeeUid={data.employee.uid}
          employeeName={data.employee.name}
          editing={editingProject}
          isSubmitting={createProject.isPending || updateProject.isPending}
          errorMessage={
            createProject.error || updateProject.error
              ? ((createProject.error || updateProject.error) instanceof ApiError
                  ? ((createProject.error || updateProject.error) as ApiError).message
                  : "Unable to save project timeline.")
              : null
          }
          onSubmit={(input) => {
            if (editingProject) {
              updateProject.mutate({ id: editingProject._id, input });
              return;
            }
            createProject.mutate(input);
          }}
          onClose={() => {
            setIsProjectModalOpen(false);
            setEditingProject(null);
          }}
        />
      )}
    </div>
  );
}
