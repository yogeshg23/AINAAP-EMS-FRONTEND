"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type FormEvent } from "react";
import { Avatar } from "@/components/atoms/Avatar";
import { Button } from "@/components/atoms/Button";
import { TextField } from "@/components/molecules/TextField";
import { hrmsApi } from "@/lib/hrms-api";
import { Permission, hasPermission } from "@/lib/permissions";
import { RemoteConfigKey } from "@/lib/types/remote-config";
import { useRemoteConfig } from "@/lib/use-remote-config";
import type { Employee } from "@/lib/types/employee";
import {
  ProjectCategory,
  ProjectMeetingStatus,
  ProjectPriority,
  ProjectProductionStage,
  ProjectResourceCategory,
  ProjectResourceStatus,
  ProjectStatus,
  type CreateProjectInput,
  type CreateProjectMeetingInput,
  type ProjectChecklistItem,
  type ProjectMeetingRecord,
  type ProjectRecord,
  type ProjectResourceItem,
} from "@/lib/types/projects";
import {
  DEFAULT_ASMR_CHECKLIST,
  MEETING_STATUS_STYLES,
  PRIORITY_LABELS,
  PRIORITY_STYLES,
  RESOURCE_CATEGORY_LABELS,
  RESOURCE_PRESET_KITS,
  RESOURCE_STATUS_LABELS,
  RESOURCE_STATUS_STYLES,
  SCALE_RATIO_OPTIONS,
  STAGE_LABELS,
  STAGE_ORDER,
  STATUS_LABELS,
  STATUS_STYLES,
  VIDEO_FORMAT_OPTIONS,
} from "./project-presets";

type ProjectsTab = "assigned" | "upcoming" | "meetings";

function formatDate(value: string | null | undefined): string {
  if (!value) return "TBD";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "TBD";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "TBD";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "TBD";
  return new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

function toDateInputValue(value: string | null | undefined): string {
  if (!value) return "";
  return value.slice(0, 10);
}

function toDateTimeLocalValue(value: string | null | undefined): string {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  const offset = parsed.getTimezoneOffset();
  const local = new Date(parsed.getTime() - offset * 60_000);
  return local.toISOString().slice(0, 16);
}

function isHttpUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  return /^https?:\/\//i.test(value.trim());
}

function isProjectOverdue(project: ProjectRecord, referenceTimestamp: number): boolean {
  if (!project.dueDate || project.status === ProjectStatus.COMPLETED) return false;
  const due = new Date(project.dueDate);
  if (Number.isNaN(due.getTime())) return false;
  const ref = new Date(referenceTimestamp);
  ref.setHours(0, 0, 0, 0);
  return due < ref;
}

type ProjectModalState = {
  mode: "create" | "edit" | "activate";
  defaultCategory: ProjectCategory;
  project?: ProjectRecord;
};

type MeetingModalState = {
  mode: "create" | "edit";
  defaultProjectId?: string;
  meeting?: ProjectMeetingRecord;
};

export function ProjectsManagement({ employee }: { employee: Employee }) {
  const queryClient = useQueryClient();
  const remoteConfig = useRemoteConfig(true);
  const employeeSelfProgressUpdate = remoteConfig.getBoolean(RemoteConfigKey.EMPLOYEE_SELF_PROGRESS_UPDATE, true);
  const [mountTimestamp] = useState(() => Date.now());
  const isReadOnly = Boolean(employee.impersonatedBy);
  const canManageProjects =
    !isReadOnly && hasPermission(employee.roles, Permission.PROJECTS_MANAGE);

  const [activeTab, setActiveTab] = useState<ProjectsTab>("assigned");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [meetingFilter, setMeetingFilter] = useState<string>("all");
  const [projectModal, setProjectModal] = useState<ProjectModalState | null>(null);
  const [progressTarget, setProgressTarget] = useState<ProjectRecord | null>(null);
  const [meetingModal, setMeetingModal] = useState<MeetingModalState | null>(null);
  const [confirmDeleteProjectId, setConfirmDeleteProjectId] = useState<string | null>(null);
  const [confirmDeleteMeetingId, setConfirmDeleteMeetingId] = useState<string | null>(null);
  const [expandedResourcesId, setExpandedResourcesId] = useState<string | null>(null);

  const projectsQuery = useQuery({
    queryKey: ["projects", "list", employee.uid],
    queryFn: () => hrmsApi.projects(),
  });

  const meetingsQuery = useQuery({
    queryKey: ["projects", "meetings", employee.uid],
    queryFn: () => hrmsApi.projectMeetings(),
  });

  const employeesQuery = useQuery({
    queryKey: ["employees", "projects-directory"],
    queryFn: hrmsApi.activeEmployees,
    enabled: canManageProjects,
  });

  function refreshAll() {
    void queryClient.invalidateQueries({ queryKey: ["projects"] });
  }

  const deleteProjectMutation = useMutation({
    mutationFn: (id: string) => hrmsApi.deleteProject(id),
    onSuccess: () => {
      setConfirmDeleteProjectId(null);
      refreshAll();
    },
  });

  const deleteMeetingMutation = useMutation({
    mutationFn: (id: string) => hrmsApi.deleteProjectMeeting(id),
    onSuccess: () => {
      setConfirmDeleteMeetingId(null);
      refreshAll();
    },
  });

  const updateMeetingStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ProjectMeetingStatus }) =>
      hrmsApi.updateProjectMeeting(id, { status }),
    onSuccess: () => {
      refreshAll();
    },
  });

  const allProjects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);
  const allMeetings = useMemo(() => meetingsQuery.data ?? [], [meetingsQuery.data]);
  const directory = useMemo(() => employeesQuery.data ?? [], [employeesQuery.data]);

  const assignedProjects = useMemo(
    () => allProjects.filter((project) => project.category === ProjectCategory.ASSIGNED),
    [allProjects],
  );
  const upcomingProjects = useMemo(
    () => allProjects.filter((project) => project.category === ProjectCategory.UPCOMING),
    [allProjects],
  );

  const scheduledUpcomingMeetings = useMemo(
    () =>
      allMeetings.filter(
        (meeting) =>
          meeting.status === ProjectMeetingStatus.SCHEDULED &&
          new Date(meeting.scheduledAt).getTime() >= mountTimestamp - 30 * 60_000,
      ),
    [allMeetings, mountTimestamp],
  );

  const nextGlobalMeeting = scheduledUpcomingMeetings[0] ?? null;

  const resourceStats = useMemo(() => {
    let totalItems = 0;
    let readyItems = 0;
    let totalRequired = 0;
    let totalUsed = 0;
    for (const project of assignedProjects) {
      for (const item of project.resources ?? []) {
        totalItems += 1;
        if (item.status === ProjectResourceStatus.READY) readyItems += 1;
        totalRequired += item.requiredQty;
        totalUsed += item.usedQty;
      }
    }
    return {
      totalItems,
      readyItems,
      totalRequired,
      totalUsed,
      avgProgress:
        assignedProjects.length > 0
          ? Math.round(
              assignedProjects.reduce((acc, item) => acc + item.progressPercent, 0) /
                assignedProjects.length,
            )
          : 0,
    };
  }, [assignedProjects]);

  const filteredAssigned = useMemo(() => {
    const query = search.trim().toLowerCase();
    return assignedProjects.filter((project) => {
      if (statusFilter !== "all" && project.status !== statusFilter) return false;
      if (stageFilter !== "all" && project.productionStage !== stageFilter) return false;
      if (!query) return true;
      return [
        project.title,
        project.code,
        project.clientOrTeam,
        project.description,
        project.asmrSoundFocus,
        project.setLocation,
        ...project.assignees.map((person) => person.name),
        ...(project.resources ?? []).map((resource) => resource.name),
      ].some((value) => value?.toLowerCase().includes(query));
    });
  }, [assignedProjects, search, stageFilter, statusFilter]);

  const filteredUpcoming = useMemo(() => {
    const query = search.trim().toLowerCase();
    return upcomingProjects.filter((project) => {
      if (!query) return true;
      return [
        project.title,
        project.code,
        project.clientOrTeam,
        project.description,
        project.asmrSoundFocus,
        ...project.assignees.map((person) => person.name),
      ].some((value) => value?.toLowerCase().includes(query));
    });
  }, [upcomingProjects, search]);

  const filteredMeetings = useMemo(() => {
    const query = search.trim().toLowerCase();
    return allMeetings.filter((meeting) => {
      if (meetingFilter !== "all" && meeting.status !== meetingFilter) return false;
      if (!query) return true;
      return [
        meeting.title,
        meeting.projectTitle,
        meeting.projectCode,
        meeting.agenda,
        meeting.locationOrLink,
        ...meeting.participants.map((person) => person.name),
      ].some((value) => value?.toLowerCase().includes(query));
    });
  }, [allMeetings, meetingFilter, search]);

  function canUpdateOwnProgress(project: ProjectRecord): boolean {
    if (isReadOnly) return false;
    if (canManageProjects) return true;
    if (!employeeSelfProgressUpdate) return false;
    return (
      project.assignees.some((person) => person.uid === employee.uid) ||
      project.lead?.uid === employee.uid
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
      <section className="rounded-3xl border border-emerald-900/10 bg-gradient-to-br from-white via-white to-[#edf6f0] p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-100/80 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-800">
              Miniature Construction ASMR Production Hub
            </span>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
              Projects, Resources &amp; Discussion Schedule
            </h1>
            <p className="mt-1.5 text-sm leading-6 text-slate-600">
              {canManageProjects
                ? "Define episode titles, timelines, deadlines, required vs. used studio resources, cure times, ASMR shoot checklists, upcoming pipeline ideas, and discussion meetings."
                : "Track your assigned builds, update consumed materials & stage progress, view upcoming shoots, and join project discussion meetings."}
            </p>
          </div>

          {canManageProjects && (
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                onClick={() =>
                  setProjectModal({
                    mode: "create",
                    defaultCategory: ProjectCategory.ASSIGNED,
                  })
                }
              >
                + Assign project
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  setProjectModal({
                    mode: "create",
                    defaultCategory: ProjectCategory.UPCOMING,
                  })
                }
              >
                + Upcoming project
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setMeetingModal({ mode: "create" })}
              >
                + Discussion meeting
              </Button>
            </div>
          )}
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {canManageProjects ? "Assigned builds" : "My assigned builds"}
            </p>
            <p className="mt-2 text-2xl font-semibold text-slate-950">{assignedProjects.length}</p>
            <p className="mt-1 text-xs text-slate-500">
              {assignedProjects.filter((p) => p.status === ProjectStatus.IN_PROGRESS).length} in active production · {resourceStats.avgProgress}% avg
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Resources ready / tracked
            </p>
            <p className="mt-2 text-2xl font-semibold text-slate-950">
              {resourceStats.readyItems} / {resourceStats.totalItems}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Used {resourceStats.totalUsed} of {resourceStats.totalRequired} total units
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Upcoming project list
            </p>
            <p className="mt-2 text-2xl font-semibold text-slate-950">{upcomingProjects.length}</p>
            <p className="mt-1 text-xs text-slate-500">
              Planned builds awaiting kickoff
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Discussion meetings
            </p>
            <p className="mt-2 text-2xl font-semibold text-slate-950">
              {scheduledUpcomingMeetings.length}
            </p>
            <p className="mt-1 truncate text-xs text-emerald-700">
              {nextGlobalMeeting
                ? `Next: ${formatDateTime(nextGlobalMeeting.scheduledAt)}`
                : "No upcoming discussions scheduled"}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div role="tablist" aria-label="Project sections" className="flex flex-wrap gap-1.5 rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "assigned"}
              onClick={() => setActiveTab("assigned")}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                activeTab === "assigned"
                  ? "bg-white text-slate-950 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Assigned projects ({assignedProjects.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "upcoming"}
              onClick={() => setActiveTab("upcoming")}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                activeTab === "upcoming"
                  ? "bg-white text-slate-950 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Upcoming project list ({upcomingProjects.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "meetings"}
              onClick={() => setActiveTab("meetings")}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                activeTab === "meetings"
                  ? "bg-white text-slate-950 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Discussion meetings ({allMeetings.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search title, resource, audio focus, crew…"
              className="min-h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none transition focus:border-emerald-500 focus:bg-white sm:w-64"
            />
            {activeTab === "assigned" && (
              <>
                <select
                  aria-label="Filter projects by stage"
                  value={stageFilter}
                  onChange={(event) => setStageFilter(event.target.value)}
                  className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-emerald-500"
                >
                  <option value="all">All stages</option>
                  {STAGE_ORDER.map((stage) => (
                    <option key={stage} value={stage}>
                      {STAGE_LABELS[stage]}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter projects by status"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-emerald-500"
                >
                  <option value="all">All statuses</option>
                  {Object.values(ProjectStatus).map((status) => (
                    <option key={status} value={status}>
                      {STATUS_LABELS[status]}
                    </option>
                  ))}
                </select>
              </>
            )}
            {activeTab === "meetings" && (
              <select
                aria-label="Filter meetings by status"
                value={meetingFilter}
                onChange={(event) => setMeetingFilter(event.target.value)}
                className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-emerald-500"
              >
                <option value="all">All meetings</option>
                <option value={ProjectMeetingStatus.SCHEDULED}>Scheduled</option>
                <option value={ProjectMeetingStatus.COMPLETED}>Completed</option>
                <option value={ProjectMeetingStatus.CANCELLED}>Cancelled</option>
              </select>
            )}
          </div>
        </div>

        {(projectsQuery.isError || meetingsQuery.isError) && (
          <div role="alert" className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {(projectsQuery.error instanceof Error && projectsQuery.error.message) ||
              (meetingsQuery.error instanceof Error && meetingsQuery.error.message) ||
              "Unable to load projects data."}
          </div>
        )}

        {(projectsQuery.isLoading || meetingsQuery.isLoading) && (
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {[1, 2, 3, 4].map((card) => (
              <div key={card} className="h-44 animate-pulse rounded-2xl border border-slate-100 bg-slate-50" />
            ))}
          </div>
        )}

        {!projectsQuery.isLoading && activeTab === "assigned" && (
          <div className="mt-6">
            {filteredAssigned.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center">
                <p className="text-sm font-semibold text-slate-700">No assigned builds found</p>
                <p className="mt-1 text-xs text-slate-500">
                  {canManageProjects
                    ? "Create and assign a miniature build with timeline, deadline, and resources or promote one from the Upcoming Project List."
                    : "Projects assigned to you by an administrator will appear here."}
                </p>
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {filteredAssigned.map((project) => {
                  const overdue = isProjectOverdue(project, mountTimestamp);
                  const confirmingDelete = confirmDeleteProjectId === project.id;
                  const resources = project.resources ?? [];
                  const checklist = project.checklist ?? [];
                  const doneChecklist = checklist.filter((item) => item.done).length;
                  const resourcesExpanded = expandedResourcesId === project.id;
                  const stageIndex = Math.max(0, STAGE_ORDER.indexOf(project.productionStage));

                  return (
                    <article
                      key={project.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-emerald-200 hover:shadow-sm"
                    >
                      <div>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {project.code && (
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold tracking-wide text-slate-600">
                                {project.code}
                              </span>
                            )}
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[project.status]}`}>
                              {STATUS_LABELS[project.status]}
                            </span>
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${PRIORITY_STYLES[project.priority]}`}>
                              {PRIORITY_LABELS[project.priority]}
                            </span>
                            {project.scaleRatio && (
                              <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700">
                                Scale {project.scaleRatio}
                              </span>
                            )}
                            {overdue && (
                              <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                                Past deadline
                              </span>
                            )}
                          </div>
                          {project.clientOrTeam && (
                            <span className="text-xs font-medium text-slate-400">{project.clientOrTeam}</span>
                          )}
                        </div>

                        <h2 className="mt-3 text-lg font-semibold text-slate-950">{project.title}</h2>
                        {project.description && (
                          <p className="mt-1 line-clamp-2 text-sm text-slate-600">{project.description}</p>
                        )}

                        <div className="mt-3 rounded-xl bg-[#f5f8f6] p-3">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-emerald-900">
                              Stage: {STAGE_LABELS[project.productionStage] ?? "Concept"}
                            </span>
                            <span className="font-semibold text-slate-700">
                              Step {stageIndex + 1}/{STAGE_ORDER.length} · {project.progressPercent}%
                            </span>
                          </div>
                          <div className="mt-2 grid grid-cols-6 gap-1">
                            {STAGE_ORDER.map((stage, idx) => (
                              <div
                                key={stage}
                                title={STAGE_LABELS[stage]}
                                className={`h-1.5 rounded-full transition ${
                                  idx <= stageIndex ? "bg-emerald-600" : "bg-slate-200"
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="mt-3 grid gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs text-slate-600 sm:grid-cols-2">
                          <div>
                            <span className="text-slate-400">Timeline &amp; deadline: </span>
                            <span className="font-semibold text-slate-800">
                              {formatDate(project.startDate)} → {formatDate(project.dueDate)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400">Set / Format: </span>
                            <span className="font-medium text-slate-800">
                              {[project.setLocation, project.videoFormat].filter(Boolean).join(" · ") || "Standard Studio"}
                            </span>
                          </div>
                          {(project.targetDurationMinutes || project.dryingCureHours !== null) && (
                            <div>
                              <span className="text-slate-400">Runtime / Cure: </span>
                              <span className="font-medium text-slate-800">
                                {project.targetDurationMinutes ? `${project.targetDurationMinutes}m video` : "—"}
                                {project.dryingCureHours !== null ? ` · ${project.dryingCureHours}h cure` : ""}
                              </span>
                            </div>
                          )}
                          <div>
                            <span className="text-slate-400">Lead: </span>
                            <span className="font-medium text-slate-800">
                              {project.lead?.name ?? "Unassigned"}
                            </span>
                          </div>
                          {project.asmrSoundFocus && (
                            <div className="sm:col-span-2">
                              <span className="text-slate-400">ASMR sound focus: </span>
                              <span className="font-medium text-slate-800">{project.asmrSoundFocus}</span>
                            </div>
                          )}
                        </div>

                        {resources.length > 0 && (
                          <div className="mt-3 rounded-xl border border-slate-200/80 p-3">
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-xs">
                                <span className="font-semibold text-slate-800">
                                  Resources ({resources.length})
                                </span>
                                <span className="ml-2 text-slate-500">
                                  {resources.filter((r) => r.status === ProjectResourceStatus.READY).length} ready ·{" "}
                                  {resources.filter((r) => r.status === ProjectResourceStatus.NEEDED || r.status === ProjectResourceStatus.ORDERED).length} pending
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedResourcesId(resourcesExpanded ? null : project.id)
                                }
                                className="text-xs font-semibold text-emerald-700 hover:text-emerald-900"
                              >
                                {resourcesExpanded ? "Hide list" : "View required & used"}
                              </button>
                            </div>

                            {resourcesExpanded ? (
                              <div className="mt-2.5 overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                  <thead>
                                    <tr className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400">
                                      <th className="py-1.5 pr-2">Resource</th>
                                      <th className="px-2 py-1.5">Required</th>
                                      <th className="px-2 py-1.5">Used</th>
                                      <th className="py-1.5 pl-2 text-right">Status</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {resources.map((item, idx) => (
                                      <tr key={`${item.name}-${idx}`}>
                                        <td className="py-1.5 pr-2 font-medium text-slate-800">
                                          {item.name}
                                          <span className="ml-1.5 text-[10px] text-slate-400">
                                            ({RESOURCE_CATEGORY_LABELS[item.category]})
                                          </span>
                                        </td>
                                        <td className="px-2 py-1.5 text-slate-700">
                                          {item.requiredQty} {item.unit}
                                        </td>
                                        <td className="px-2 py-1.5 font-semibold text-slate-900">
                                          {item.usedQty} {item.unit}
                                        </td>
                                        <td className="py-1.5 pl-2 text-right">
                                          <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${RESOURCE_STATUS_STYLES[item.status]}`}>
                                            {RESOURCE_STATUS_LABELS[item.status]}
                                          </span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            ) : (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {resources.slice(0, 4).map((item, idx) => (
                                  <span
                                    key={`${item.name}-${idx}`}
                                    className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700"
                                  >
                                    {item.name}: {item.usedQty}/{item.requiredQty} {item.unit}
                                  </span>
                                ))}
                                {resources.length > 4 && (
                                  <span className="rounded-lg bg-slate-50 px-2 py-0.5 text-[11px] text-slate-500">
                                    +{resources.length - 4} more
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {checklist.length > 0 && (
                          <div className="mt-2.5 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                            <span>ASMR Readiness Checklist</span>
                            <span className="font-semibold text-emerald-800">
                              {doneChecklist} / {checklist.length} ready
                            </span>
                          </div>
                        )}

                        {project.nextMeeting && (
                          <div className="mt-3 rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-3.5 py-2.5 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-emerald-900">
                                Discussion: {project.nextMeeting.title}
                              </span>
                              <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-emerald-800">
                                {formatDateTime(project.nextMeeting.scheduledAt)} ({project.nextMeeting.durationMinutes}m)
                              </span>
                            </div>
                            {project.nextMeeting.locationOrLink && (
                              <p className="mt-1 truncate text-emerald-800">
                                {isHttpUrl(project.nextMeeting.locationOrLink) ? (
                                  <a
                                    href={project.nextMeeting.locationOrLink}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="underline hover:text-emerald-950"
                                  >
                                    {project.nextMeeting.locationOrLink}
                                  </a>
                                ) : (
                                  project.nextMeeting.locationOrLink
                                )}
                              </p>
                            )}
                          </div>
                        )}

                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium text-slate-400">Crew:</span>
                          {project.assignees.map((person) => (
                            <span
                              key={person.uid}
                              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 py-0.5 pl-1 pr-2.5 text-xs font-medium text-slate-700"
                            >
                              <Avatar name={person.name} photoUrl={person.photoUrl} className="size-5 text-[10px]" />
                              {person.name}
                            </span>
                          ))}
                        </div>
                      </div>

                      <footer className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {canUpdateOwnProgress(project) && (
                            <button
                              type="button"
                              onClick={() => setProgressTarget(project)}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-800"
                            >
                              Log usage &amp; stage
                            </button>
                          )}
                          {canManageProjects && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setMeetingModal({ mode: "create", defaultProjectId: project.id })
                                }
                                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
                              >
                                + Discussion time
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setProjectModal({
                                    mode: "edit",
                                    defaultCategory: project.category,
                                    project,
                                  })
                                }
                                className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                              >
                                Edit
                              </button>
                            </>
                          )}
                        </div>

                        {canManageProjects && (
                          confirmingDelete ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deleteProjectMutation.isPending}
                                onClick={() => deleteProjectMutation.mutate(project.id)}
                                className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                              >
                                Confirm delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProjectId(null)}
                                className="rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProjectId(project.id)}
                              className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                            >
                              Delete
                            </button>
                          )
                        )}
                      </footer>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {!projectsQuery.isLoading && activeTab === "upcoming" && (
          <div className="mt-6">
            {filteredUpcoming.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center">
                <p className="text-sm font-semibold text-slate-700">Upcoming project list is empty</p>
                <p className="mt-1 text-xs text-slate-500">
                  {canManageProjects
                    ? "Add upcoming miniature builds to stage materials, ASMR specs, and pre-shoot discussion times."
                    : "Upcoming initiatives created by administrators will appear here."}
                </p>
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {filteredUpcoming.map((project) => {
                  const confirmingDelete = confirmDeleteProjectId === project.id;
                  const resources = project.resources ?? [];
                  return (
                    <article
                      key={project.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#fbfdfc] p-5 transition hover:border-emerald-200"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                              Upcoming build
                            </span>
                            {project.code && (
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                                {project.code}
                              </span>
                            )}
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${PRIORITY_STYLES[project.priority]}`}>
                              {PRIORITY_LABELS[project.priority]}
                            </span>
                            {project.scaleRatio && (
                              <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700">
                                {project.scaleRatio}
                              </span>
                            )}
                          </div>
                          {project.expectedStartDate && (
                            <span className="text-xs font-semibold text-slate-600">
                              Target kickoff: {formatDate(project.expectedStartDate)}
                            </span>
                          )}
                        </div>

                        <h2 className="mt-3 text-lg font-semibold text-slate-950">{project.title}</h2>
                        {project.clientOrTeam && (
                          <p className="mt-0.5 text-xs font-medium text-slate-500">{project.clientOrTeam}</p>
                        )}
                        {project.description && (
                          <p className="mt-2 text-sm leading-6 text-slate-600">{project.description}</p>
                        )}

                        {project.asmrSoundFocus && (
                          <p className="mt-2 text-xs text-slate-600">
                            <span className="font-semibold text-slate-700">ASMR focus:</span>{" "}
                            {project.asmrSoundFocus}
                          </p>
                        )}

                        {resources.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {resources.slice(0, 5).map((item, idx) => (
                              <span
                                key={`${item.name}-${idx}`}
                                className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700"
                              >
                                {item.name} ({item.requiredQty} {item.unit})
                              </span>
                            ))}
                            {resources.length > 5 && (
                              <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500">
                                +{resources.length - 5} more
                              </span>
                            )}
                          </div>
                        )}

                        {project.nextMeeting && (
                          <div className="mt-3 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2.5 text-xs">
                            <p className="font-semibold text-emerald-900">
                              Discussion meeting: {project.nextMeeting.title}
                            </p>
                            <p className="mt-0.5 text-emerald-800">
                              {formatDateTime(project.nextMeeting.scheduledAt)} · {project.nextMeeting.durationMinutes} mins
                              {project.nextMeeting.locationOrLink ? ` · ${project.nextMeeting.locationOrLink}` : ""}
                            </p>
                          </div>
                        )}

                        {project.assignees.length > 0 && (
                          <div className="mt-4 flex flex-wrap items-center gap-2">
                            <span className="text-xs font-medium text-slate-400">Proposed crew:</span>
                            {project.assignees.map((person) => (
                              <span
                                key={person.uid}
                                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white py-0.5 pl-1 pr-2.5 text-xs font-medium text-slate-700"
                              >
                                <Avatar name={person.name} photoUrl={person.photoUrl} className="size-5 text-[10px]" />
                                {person.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {canManageProjects && (
                        <footer className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              type="button"
                              className="min-h-8 px-3 text-xs"
                              onClick={() =>
                                setProjectModal({
                                  mode: "activate",
                                  defaultCategory: ProjectCategory.ASSIGNED,
                                  project,
                                })
                              }
                            >
                              Assign &amp; activate
                            </Button>
                            <button
                              type="button"
                              onClick={() =>
                                setMeetingModal({ mode: "create", defaultProjectId: project.id })
                              }
                              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                            >
                              + Discussion time
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setProjectModal({
                                  mode: "edit",
                                  defaultCategory: ProjectCategory.UPCOMING,
                                  project,
                                })
                              }
                              className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                            >
                              Edit
                            </button>
                          </div>

                          {confirmingDelete ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deleteProjectMutation.isPending}
                                onClick={() => deleteProjectMutation.mutate(project.id)}
                                className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                              >
                                Confirm delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProjectId(null)}
                                className="rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProjectId(project.id)}
                              className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                            >
                              Delete
                            </button>
                          )}
                        </footer>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {!meetingsQuery.isLoading && activeTab === "meetings" && (
          <div className="mt-6">
            {filteredMeetings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center">
                <p className="text-sm font-semibold text-slate-700">No project discussion meetings scheduled</p>
                <p className="mt-1 text-xs text-slate-500">
                  {canManageProjects
                    ? "Schedule a discussion time for concept lock, material staging, sound check, or final edit review."
                    : "Project discussion meeting times scheduled by administrators will appear here."}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredMeetings.map((meeting) => {
                  const confirmingDelete = confirmDeleteMeetingId === meeting.id;
                  return (
                    <article
                      key={meeting.id}
                      className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 lg:flex-row lg:items-center"
                    >
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                            {formatDateTime(meeting.scheduledAt)}
                          </span>
                          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                            {meeting.durationMinutes} min
                          </span>
                          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${MEETING_STATUS_STYLES[meeting.status]}`}>
                            {meeting.status}
                          </span>
                          {meeting.projectTitle && (
                            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                              {meeting.projectCode ? `${meeting.projectCode} · ` : ""}
                              {meeting.projectTitle}
                            </span>
                          )}
                        </div>

                        <h3 className="text-base font-semibold text-slate-950">{meeting.title}</h3>
                        {meeting.agenda && (
                          <p className="text-sm text-slate-600">{meeting.agenda}</p>
                        )}

                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                          {meeting.locationOrLink && (
                            <span>
                              Location/Link:{" "}
                              {isHttpUrl(meeting.locationOrLink) ? (
                                <a
                                  href={meeting.locationOrLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="font-semibold text-emerald-700 underline hover:text-emerald-900"
                                >
                                  Join meeting
                                </a>
                              ) : (
                                <span className="font-medium text-slate-700">{meeting.locationOrLink}</span>
                              )}
                            </span>
                          )}
                          {meeting.participants.length > 0 && (
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span>Participants:</span>
                              {meeting.participants.map((person) => (
                                <span
                                  key={person.uid}
                                  className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700"
                                >
                                  {person.name}
                                </span>
                              ))}
                            </span>
                          )}
                        </div>
                      </div>

                      {canManageProjects && (
                        <div className="flex flex-wrap items-center gap-2">
                          {meeting.status === ProjectMeetingStatus.SCHEDULED && (
                            <>
                              <button
                                type="button"
                                disabled={updateMeetingStatusMutation.isPending}
                                onClick={() =>
                                  updateMeetingStatusMutation.mutate({
                                    id: meeting.id,
                                    status: ProjectMeetingStatus.COMPLETED,
                                  })
                                }
                                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                              >
                                Mark completed
                              </button>
                              <button
                                type="button"
                                disabled={updateMeetingStatusMutation.isPending}
                                onClick={() =>
                                  updateMeetingStatusMutation.mutate({
                                    id: meeting.id,
                                    status: ProjectMeetingStatus.CANCELLED,
                                  })
                                }
                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                              >
                                Cancel meeting
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setMeetingModal({ mode: "edit", meeting })}
                            className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            Edit
                          </button>
                          {confirmingDelete ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deleteMeetingMutation.isPending}
                                onClick={() => deleteMeetingMutation.mutate(meeting.id)}
                                className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMeetingId(null)}
                                className="rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100"
                              >
                                Keep
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMeetingId(meeting.id)}
                              className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                            >
                              Delete
                            </button>
                          )}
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

      {projectModal && (
        <ProjectEditorModal
          modalState={projectModal}
          employees={directory}
          onClose={() => setProjectModal(null)}
          onSaved={() => {
            setProjectModal(null);
            refreshAll();
          }}
        />
      )}

      {progressTarget && (
        <EmployeeProgressModal
          project={progressTarget}
          onClose={() => setProgressTarget(null)}
          onSaved={() => {
            setProgressTarget(null);
            refreshAll();
          }}
        />
      )}

      {meetingModal && (
        <MeetingEditorModal
          modalState={meetingModal}
          projects={allProjects}
          employees={directory}
          onClose={() => setMeetingModal(null)}
          onSaved={() => {
            setMeetingModal(null);
            refreshAll();
          }}
        />
      )}
    </div>
  );
}

function ProjectEditorModal({
  modalState,
  employees,
  onClose,
  onSaved,
}: {
  modalState: ProjectModalState;
  employees: Employee[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const existing = modalState.project;
  const isCreate = modalState.mode === "create";
  const initialCategory =
    modalState.mode === "activate"
      ? ProjectCategory.ASSIGNED
      : existing?.category ?? modalState.defaultCategory;

  const [category, setCategory] = useState<ProjectCategory>(initialCategory);
  const [title, setTitle] = useState(existing?.title ?? "");
  const [code, setCode] = useState(existing?.code ?? "");
  const [clientOrTeam, setClientOrTeam] = useState(existing?.clientOrTeam ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [priority, setPriority] = useState<ProjectPriority>(
    existing?.priority ?? ProjectPriority.MEDIUM,
  );
  const [status, setStatus] = useState<ProjectStatus>(
    modalState.mode === "activate"
      ? ProjectStatus.IN_PROGRESS
      : existing?.status ??
          (initialCategory === ProjectCategory.UPCOMING
            ? ProjectStatus.PLANNED
            : ProjectStatus.IN_PROGRESS),
  );
  const [productionStage, setProductionStage] = useState<ProjectProductionStage>(
    existing?.productionStage ??
      (initialCategory === ProjectCategory.UPCOMING
        ? ProjectProductionStage.CONCEPT_SCRIPT
        : ProjectProductionStage.SET_PREP),
  );
  const [scaleRatio, setScaleRatio] = useState(existing?.scaleRatio ?? "1:12");
  const [videoFormat, setVideoFormat] = useState<string>(
    existing?.videoFormat ?? VIDEO_FORMAT_OPTIONS[0] ?? "4K 60fps YouTube (16:9)",
  );
  const [setLocation, setSetLocation] = useState(existing?.setLocation ?? "");
  const [asmrSoundFocus, setAsmrSoundFocus] = useState(existing?.asmrSoundFocus ?? "");
  const [targetDurationMinutes, setTargetDurationMinutes] = useState(
    existing?.targetDurationMinutes ? String(existing.targetDurationMinutes) : "15",
  );
  const [dryingCureHours, setDryingCureHours] = useState(
    existing?.dryingCureHours !== null && existing?.dryingCureHours !== undefined
      ? String(existing.dryingCureHours)
      : "12",
  );
  const [resources, setResources] = useState<ProjectResourceItem[]>(
    existing?.resources ?? [],
  );
  const [checklist, setChecklist] = useState<ProjectChecklistItem[]>(
    existing?.checklist ?? (isCreate ? DEFAULT_ASMR_CHECKLIST : []),
  );
  const [newChecklistLabel, setNewChecklistLabel] = useState("");
  const [progressPercent, setProgressPercent] = useState(existing?.progressPercent ?? 0);
  const [startDate, setStartDate] = useState(toDateInputValue(existing?.startDate));
  const [dueDate, setDueDate] = useState(toDateInputValue(existing?.dueDate));
  const [expectedStartDate, setExpectedStartDate] = useState(
    toDateInputValue(existing?.expectedStartDate),
  );
  const [assigneeUids, setAssigneeUids] = useState<string[]>(
    existing?.assignees.map((person) => person.uid) ?? [],
  );
  const [leadUid, setLeadUid] = useState<string>(existing?.lead?.uid ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [includeInitialMeeting, setIncludeInitialMeeting] = useState(false);
  const [meetingTitle, setMeetingTitle] = useState("");
  const [meetingAt, setMeetingAt] = useState("");
  const [meetingDuration, setMeetingDuration] = useState(30);
  const [meetingLink, setMeetingLink] = useState("");
  const [formError, setFormError] = useState("");

  const filteredEmployees = useMemo(() => {
    const query = employeeSearch.trim().toLowerCase();
    if (!query) return employees;
    return employees.filter((emp) =>
      [emp.name, emp.email, emp.employeeCode, emp.designation].some((v) =>
        v?.toLowerCase().includes(query),
      ),
    );
  }, [employeeSearch, employees]);

  const mutation = useMutation({
    mutationFn: async () => {
      const cleanResources = resources
        .filter((item) => item.name.trim().length > 0)
        .map((item) => ({
          ...item,
          name: item.name.trim(),
          unit: item.unit.trim() || "pcs",
        }));
      const cleanChecklist = checklist
        .filter((item) => item.label.trim().length > 0)
        .map((item) => ({ label: item.label.trim(), done: Boolean(item.done) }));

      const payload: CreateProjectInput = {
        title: title.trim(),
        code: code.trim() || null,
        clientOrTeam: clientOrTeam.trim() || null,
        description: description.trim() || null,
        category,
        priority,
        status,
        productionStage,
        scaleRatio: scaleRatio.trim() || null,
        videoFormat: videoFormat.trim() || null,
        setLocation: setLocation.trim() || null,
        asmrSoundFocus: asmrSoundFocus.trim() || null,
        targetDurationMinutes: targetDurationMinutes ? Number(targetDurationMinutes) : null,
        dryingCureHours: dryingCureHours !== "" ? Number(dryingCureHours) : null,
        resources: cleanResources,
        checklist: cleanChecklist,
        progressPercent,
        startDate: category === ProjectCategory.ASSIGNED && startDate ? startDate : null,
        dueDate: category === ProjectCategory.ASSIGNED && dueDate ? dueDate : null,
        expectedStartDate:
          category === ProjectCategory.UPCOMING && expectedStartDate ? expectedStartDate : null,
        assigneeUids,
        leadUid: leadUid || null,
        notes: notes.trim() || null,
      };
      if (isCreate && includeInitialMeeting && meetingAt) {
        payload.initialMeeting = {
          scheduledAt: new Date(meetingAt).toISOString(),
          durationMinutes: meetingDuration,
          locationOrLink: meetingLink.trim() || null,
          ...(meetingTitle.trim() ? { title: meetingTitle.trim() } : {}),
        };
      }
      if (isCreate) {
        return hrmsApi.createProject(payload);
      }
      if (!existing) throw new Error("Project reference missing.");
      const { initialMeeting: _ignored, ...updatePayload } = payload;
      void _ignored;
      return hrmsApi.updateProject(existing.id, updatePayload);
    },
    onSuccess: () => onSaved(),
    onError: (error) => {
      setFormError(error instanceof Error ? error.message : "Unable to save project.");
    },
  });

  function toggleAssignee(uid: string) {
    setAssigneeUids((prev) =>
      prev.includes(uid) ? prev.filter((item) => item !== uid) : [...prev, uid],
    );
  }

  function appendPresetKit(items: ProjectResourceItem[]) {
    setResources((prev) => {
      const existingNames = new Set(prev.map((item) => item.name.toLowerCase()));
      const additions = items.filter((item) => !existingNames.has(item.name.toLowerCase()));
      return [...prev, ...additions];
    });
  }

  function addBlankResource() {
    setResources((prev) => [
      ...prev,
      {
        name: "",
        category: ProjectResourceCategory.MATERIAL,
        requiredQty: 1,
        usedQty: 0,
        unit: "pcs",
        status: ProjectResourceStatus.NEEDED,
      },
    ]);
  }

  function updateResource(index: number, patch: Partial<ProjectResourceItem>) {
    setResources((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    );
  }

  function removeResource(index: number) {
    setResources((prev) => prev.filter((_, idx) => idx !== index));
  }

  function addChecklistItem() {
    const trimmed = newChecklistLabel.trim();
    if (!trimmed) return;
    setChecklist((prev) => [...prev, { label: trimmed, done: false }]);
    setNewChecklistLabel("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    if (!title.trim()) {
      setFormError("Project title is required.");
      return;
    }
    if (category === ProjectCategory.ASSIGNED && assigneeUids.length === 0 && !leadUid) {
      setFormError("Select at least one crew member to assign this project.");
      return;
    }
    if (startDate && dueDate && dueDate < startDate) {
      setFormError("Deadline / due date must be on or after timeline start date.");
      return;
    }
    if (isCreate && includeInitialMeeting && !meetingAt) {
      setFormError("Choose a date and time for the initial project discussion meeting.");
      return;
    }
    mutation.mutate();
  }

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        className="my-auto w-full max-w-3xl rounded-3xl border border-white/70 bg-white p-6 shadow-2xl sm:p-8"
      >
        <header className="flex items-start justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">
              {modalState.mode === "activate"
                ? "Promote upcoming build"
                : isCreate
                  ? "New ASMR build project"
                  : "Edit ASMR build project"}
            </span>
            <h2 className="mt-1 text-xl font-semibold text-slate-950 sm:text-2xl">
              {modalState.mode === "activate"
                ? "Assign & activate project"
                : category === ProjectCategory.UPCOMING
                  ? "Upcoming project specification"
                  : "Project timeline, resources & crew assignment"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project modal"
            className="grid size-9 place-items-center rounded-full text-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            ×
          </button>
        </header>

        <form className="mt-5 space-y-5" onSubmit={handleSubmit}>
          <div className="flex gap-2 rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setCategory(ProjectCategory.ASSIGNED)}
              className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                category === ProjectCategory.ASSIGNED
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              Assigned project
            </button>
            <button
              type="button"
              onClick={() => setCategory(ProjectCategory.UPCOMING)}
              className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                category === ProjectCategory.UPCOMING
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              Upcoming project list
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <TextField
                label="Project title"
                placeholder="e.g. Underground Miniature Brick Villa + Rain ASMR"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
              />
            </div>
            <TextField
              label="Episode / Code"
              placeholder="Auto-generated"
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <TextField
              label="Channel / Client"
              placeholder="Main ASMR Channel"
              value={clientOrTeam}
              onChange={(event) => setClientOrTeam(event.target.value)}
            />
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Production stage</span>
              <select
                value={productionStage}
                onChange={(event) => setProductionStage(event.target.value as ProjectProductionStage)}
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500"
              >
                {STAGE_ORDER.map((stage) => (
                  <option key={stage} value={stage}>
                    {STAGE_LABELS[stage]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Priority</span>
              <select
                value={priority}
                onChange={(event) => setPriority(event.target.value as ProjectPriority)}
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500"
              >
                {Object.values(ProjectPriority).map((item) => (
                  <option key={item} value={item}>
                    {PRIORITY_LABELS[item]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Status</span>
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as ProjectStatus)}
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500"
              >
                {Object.values(ProjectStatus).map((item) => (
                  <option key={item} value={item}>
                    {STATUS_LABELS[item]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {category === ProjectCategory.ASSIGNED ? (
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField
                label="Timeline start date"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
              />
              <TextField
                label="Deadline / publish due date"
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
              />
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-slate-700">
                  Progress ({progressPercent}%)
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={progressPercent}
                  onChange={(event) => setProgressPercent(Number(event.target.value))}
                  className="mt-3 w-full accent-emerald-700"
                />
              </label>
            </div>
          ) : (
            <TextField
              label="Expected kickoff / start date"
              type="date"
              value={expectedStartDate}
              onChange={(event) => setExpectedStartDate(event.target.value)}
            />
          )}

          <div className="rounded-2xl border border-violet-200/70 bg-violet-50/30 p-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-violet-800">
              Miniature Construction &amp; ASMR Production Specs
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Scale ratio</span>
                <select
                  value={scaleRatio}
                  onChange={(event) => setScaleRatio(event.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-500"
                >
                  {SCALE_RATIO_OPTIONS.map((ratio) => (
                    <option key={ratio} value={ratio}>
                      {ratio}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Video output format</span>
                <select
                  value={videoFormat}
                  onChange={(event) => setVideoFormat(event.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-500"
                >
                  {VIDEO_FORMAT_OPTIONS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt}
                    </option>
                  ))}
                </select>
              </label>
              <TextField
                label="Set / Studio bench"
                placeholder="Soundproof Bench A"
                value={setLocation}
                onChange={(event) => setSetLocation(event.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <TextField
                  label="ASMR sound focus"
                  placeholder="Dry brick scrape, wet mortar mix, rain loop"
                  value={asmrSoundFocus}
                  onChange={(event) => setAsmrSoundFocus(event.target.value)}
                />
              </div>
              <TextField
                label="Target runtime (min)"
                type="number"
                min={1}
                max={600}
                value={targetDurationMinutes}
                onChange={(event) => setTargetDurationMinutes(event.target.value)}
              />
              <TextField
                label="Cure / dry buffer (hrs)"
                type="number"
                min={0}
                max={240}
                value={dryingCureHours}
                onChange={(event) => setDryingCureHours(event.target.value)}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Resources Required &amp; Used ({resources.length})
                </p>
                <p className="text-xs text-slate-500">
                  Track miniature bricks, cement, tools, audio mics, lighting, and consumed quantities
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {RESOURCE_PRESET_KITS.map((kit) => (
                  <button
                    key={kit.id}
                    type="button"
                    onClick={() => appendPresetKit(kit.items)}
                    className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50"
                  >
                    {kit.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={addBlankResource}
                  className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                >
                  + Custom item
                </button>
              </div>
            </div>

            {resources.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-white px-3 py-4 text-center text-xs text-slate-400">
                No resources added yet. Click a studio kit preset above or add a custom item.
              </p>
            ) : (
              <div className="space-y-2">
                {resources.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded-xl border border-slate-200 bg-white p-2.5 sm:grid-cols-12 sm:items-center"
                  >
                    <input
                      type="text"
                      placeholder="Resource name"
                      value={item.name}
                      onChange={(event) => updateResource(idx, { name: event.target.value })}
                      className="min-h-9 rounded-lg border border-slate-200 px-2.5 text-xs outline-none focus:border-emerald-500 sm:col-span-4"
                    />
                    <select
                      aria-label="Resource category"
                      value={item.category}
                      onChange={(event) =>
                        updateResource(idx, {
                          category: event.target.value as ProjectResourceCategory,
                        })
                      }
                      className="min-h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs outline-none sm:col-span-2"
                    >
                      {Object.values(ProjectResourceCategory).map((cat) => (
                        <option key={cat} value={cat}>
                          {RESOURCE_CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      title="Required quantity"
                      placeholder="Req"
                      value={item.requiredQty}
                      onChange={(event) =>
                        updateResource(idx, {
                          requiredQty: Math.max(0, Number(event.target.value) || 0),
                        })
                      }
                      className="min-h-9 rounded-lg border border-slate-200 px-2 text-xs outline-none sm:col-span-1"
                    />
                    <input
                      type="number"
                      min={0}
                      title="Used quantity"
                      placeholder="Used"
                      value={item.usedQty}
                      onChange={(event) =>
                        updateResource(idx, {
                          usedQty: Math.max(0, Number(event.target.value) || 0),
                        })
                      }
                      className="min-h-9 rounded-lg border border-slate-200 px-2 text-xs outline-none sm:col-span-1"
                    />
                    <input
                      type="text"
                      placeholder="Unit"
                      value={item.unit}
                      onChange={(event) => updateResource(idx, { unit: event.target.value })}
                      className="min-h-9 rounded-lg border border-slate-200 px-2 text-xs outline-none sm:col-span-1"
                    />
                    <select
                      aria-label="Resource status"
                      value={item.status}
                      onChange={(event) =>
                        updateResource(idx, {
                          status: event.target.value as ProjectResourceStatus,
                        })
                      }
                      className="min-h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs outline-none sm:col-span-2"
                    >
                      {Object.values(ProjectResourceStatus).map((st) => (
                        <option key={st} value={st}>
                          {RESOURCE_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => removeResource(idx)}
                      aria-label="Remove resource"
                      className="grid size-8 place-items-center rounded-lg text-sm text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:col-span-1"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900">
                Production Efficiency Checklist ({checklist.filter((c) => c.done).length}/{checklist.length})
              </p>
              {checklist.length === 0 && (
                <button
                  type="button"
                  onClick={() => setChecklist(DEFAULT_ASMR_CHECKLIST)}
                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  Load ASMR shoot checklist
                </button>
              )}
            </div>
            <div className="space-y-1.5">
              {checklist.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-1.5 text-xs">
                  <label className="flex flex-1 cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() =>
                        setChecklist((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, done: !c.done } : c)),
                        )
                      }
                      className="size-3.5 accent-emerald-700"
                    />
                    <span className={item.done ? "line-through text-slate-400" : "text-slate-700"}>
                      {item.label}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setChecklist((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newChecklistLabel}
                onChange={(event) => setNewChecklistLabel(event.target.value)}
                placeholder="Add custom quality or studio check…"
                className="min-h-9 flex-1 rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={addChecklistItem}
                className="rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Add check
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Build concept &amp; scope</span>
              <textarea
                rows={2}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Describe structure, key scenes, time-lapse shots…"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Studio / safety notes</span>
              <textarea
                rows={2}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Cure warnings, camera angle notes, safety reminders…"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
            </label>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-slate-800">
                  {category === ProjectCategory.ASSIGNED
                    ? "Assign production crew"
                    : "Proposed crew (optional)"}
                </p>
                <p className="text-xs text-slate-500">{assigneeUids.length} selected</p>
              </div>
              <input
                type="search"
                value={employeeSearch}
                onChange={(event) => setEmployeeSearch(event.target.value)}
                placeholder="Filter employees…"
                className="min-h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-emerald-500"
              />
            </div>

            <div className="mt-3 grid max-h-40 gap-1.5 overflow-y-auto sm:grid-cols-2">
              {filteredEmployees.map((emp) => {
                const checked = assigneeUids.includes(emp.uid);
                return (
                  <label
                    key={emp.uid}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs transition ${
                      checked
                        ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAssignee(emp.uid)}
                      className="size-4 accent-emerald-700"
                    />
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {emp.name}
                      {emp.designation ? ` · ${emp.designation}` : ""}
                    </span>
                  </label>
                );
              })}
            </div>

            <label className="mt-3 block space-y-1">
              <span className="text-xs font-semibold text-slate-600">Project lead / Director (optional)</span>
              <select
                value={leadUid}
                onChange={(event) => setLeadUid(event.target.value)}
                className="min-h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-emerald-500"
              >
                <option value="">No dedicated lead</option>
                {employees.map((emp) => (
                  <option key={emp.uid} value={emp.uid}>
                    {emp.name} {emp.designation ? `(${emp.designation})` : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {isCreate && (
            <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/40 p-4">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    Schedule project discussion meeting time
                  </p>
                  <p className="text-xs text-slate-500">
                    Optionally set an initial concept, set-prep, or audio alignment meeting
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={includeInitialMeeting}
                  onChange={(event) => setIncludeInitialMeeting(event.target.checked)}
                  className="size-4 accent-emerald-700"
                />
              </label>

              {includeInitialMeeting && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <TextField
                    label="Discussion topic"
                    placeholder="Pre-production & resource lock"
                    value={meetingTitle}
                    onChange={(event) => setMeetingTitle(event.target.value)}
                  />
                  <TextField
                    label="Meeting date & time"
                    type="datetime-local"
                    value={meetingAt}
                    onChange={(event) => setMeetingAt(event.target.value)}
                    required={includeInitialMeeting}
                  />
                  <TextField
                    label="Duration (minutes)"
                    type="number"
                    min={10}
                    max={480}
                    value={String(meetingDuration)}
                    onChange={(event) => setMeetingDuration(Number(event.target.value) || 30)}
                  />
                  <TextField
                    label="Meeting link or studio room"
                    placeholder="https://meet.google.com/... or Studio Room"
                    value={meetingLink}
                    onChange={(event) => setMeetingLink(event.target.value)}
                  />
                </div>
              )}
            </div>
          )}

          {formError && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
              {formError}
            </p>
          )}

          <footer className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending
                ? "Saving…"
                : modalState.mode === "activate"
                  ? "Assign & activate"
                  : isCreate
                    ? "Save project"
                    : "Update project"}
            </Button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function EmployeeProgressModal({
  project,
  onClose,
  onSaved,
}: {
  project: ProjectRecord;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [status, setStatus] = useState<ProjectStatus>(project.status);
  const [productionStage, setProductionStage] = useState<ProjectProductionStage>(
    project.productionStage,
  );
  const [progressPercent, setProgressPercent] = useState(project.progressPercent);
  const [resources, setResources] = useState<ProjectResourceItem[]>(project.resources ?? []);
  const [checklist, setChecklist] = useState<ProjectChecklistItem[]>(project.checklist ?? []);
  const [notes, setNotes] = useState(project.notes ?? "");
  const [errorMsg, setErrorMsg] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      hrmsApi.updateProject(project.id, {
        status,
        productionStage,
        progressPercent,
        resources,
        checklist,
        notes: notes.trim() || null,
      }),
    onSuccess: () => onSaved(),
    onError: (error) => {
      setErrorMsg(error instanceof Error ? error.message : "Unable to update progress.");
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg("");
    mutation.mutate();
  }

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section role="dialog" aria-modal="true" className="my-auto w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl">
        <header className="flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Production update
            </span>
            <h2 className="mt-1 text-lg font-semibold text-slate-950">{project.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close progress modal"
            className="grid size-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100"
          >
            ×
          </button>
        </header>

        <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Production stage</span>
              <select
                value={productionStage}
                onChange={(event) =>
                  setProductionStage(event.target.value as ProjectProductionStage)
                }
                className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-500"
              >
                {STAGE_ORDER.map((stage) => (
                  <option key={stage} value={stage}>
                    {STAGE_LABELS[stage]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-slate-700">Status</span>
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as ProjectStatus)}
                className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-500"
              >
                {Object.values(ProjectStatus).map((item) => (
                  <option key={item} value={item}>
                    {STATUS_LABELS[item]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-slate-700">
              Completion: {progressPercent}%
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={progressPercent}
              onChange={(event) => setProgressPercent(Number(event.target.value))}
              className="w-full accent-emerald-700"
            />
          </label>

          {resources.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
              <p className="text-xs font-semibold text-slate-700">Log resources used on set</p>
              <div className="max-h-44 space-y-1.5 overflow-y-auto">
                {resources.map((item, idx) => (
                  <div
                    key={`${item.name}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-slate-800">
                      {item.name} ({item.requiredQty} {item.unit} req)
                    </span>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1 text-slate-500">
                        Used:
                        <input
                          type="number"
                          min={0}
                          value={item.usedQty}
                          onChange={(event) =>
                            setResources((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? { ...r, usedQty: Math.max(0, Number(event.target.value) || 0) }
                                  : r,
                              ),
                            )
                          }
                          className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-900"
                        />
                      </label>
                      <select
                        value={item.status}
                        onChange={(event) =>
                          setResources((prev) =>
                            prev.map((r, i) =>
                              i === idx
                                ? { ...r, status: event.target.value as ProjectResourceStatus }
                                : r,
                            ),
                          )
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                      >
                        {Object.values(ProjectResourceStatus).map((st) => (
                          <option key={st} value={st}>
                            {RESOURCE_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {checklist.length > 0 && (
            <div className="rounded-2xl border border-slate-200 p-3.5 space-y-1.5">
              <p className="text-xs font-semibold text-slate-700">ASMR shoot readiness checklist</p>
              <div className="max-h-36 space-y-1 overflow-y-auto">
                {checklist.map((item, idx) => (
                  <label key={idx} className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() =>
                        setChecklist((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, done: !c.done } : c)),
                        )
                      }
                      className="size-3.5 accent-emerald-700"
                    />
                    <span className={item.done ? "line-through text-slate-400" : ""}>
                      {item.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-slate-700">Shift handover / shoot notes</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Curing status, retake audio needed, or prop shortages…"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            />
          </label>

          {errorMsg && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {errorMsg}
            </p>
          )}

          <footer className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : "Save update"}
            </Button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function MeetingEditorModal({
  modalState,
  projects,
  employees,
  onClose,
  onSaved,
}: {
  modalState: MeetingModalState;
  projects: ProjectRecord[];
  employees: Employee[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const existing = modalState.meeting;
  const isCreate = modalState.mode === "create";
  const initialProjectId = existing?.projectId ?? modalState.defaultProjectId ?? "";
  const matchedInitialProject = projects.find((p) => p.id === initialProjectId);

  const [projectId, setProjectId] = useState(initialProjectId);
  const [title, setTitle] = useState(
    existing?.title ??
      (matchedInitialProject ? `${matchedInitialProject.title} · Discussion` : ""),
  );
  const [scheduledAt, setScheduledAt] = useState(
    toDateTimeLocalValue(existing?.scheduledAt),
  );
  const [durationMinutes, setDurationMinutes] = useState(existing?.durationMinutes ?? 30);
  const [locationOrLink, setLocationOrLink] = useState(existing?.locationOrLink ?? "");
  const [agenda, setAgenda] = useState(existing?.agenda ?? "");
  const [status, setStatus] = useState<ProjectMeetingStatus>(
    existing?.status ?? ProjectMeetingStatus.SCHEDULED,
  );
  const [participantUids, setParticipantUids] = useState<string[]>(
    existing?.participants.map((p) => p.uid) ??
      matchedInitialProject?.assignees.map((a) => a.uid) ??
      [],
  );
  const [formError, setFormError] = useState("");

  function handleProjectSelection(nextProjectId: string) {
    setProjectId(nextProjectId);
    if (isCreate && nextProjectId) {
      const target = projects.find((p) => p.id === nextProjectId);
      if (target) {
        if (!title.trim()) setTitle(`${target.title} · Discussion`);
        if (target.assignees.length > 0) {
          setParticipantUids(target.assignees.map((a) => a.uid));
        }
      }
    }
  }

  function toggleParticipant(uid: string) {
    setParticipantUids((prev) =>
      prev.includes(uid) ? prev.filter((item) => item !== uid) : [...prev, uid],
    );
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const payload: CreateProjectMeetingInput = {
        projectId: projectId || null,
        title: title.trim(),
        scheduledAt: new Date(scheduledAt).toISOString(),
        durationMinutes,
        locationOrLink: locationOrLink.trim() || null,
        agenda: agenda.trim() || null,
        participantUids,
        status,
      };
      if (isCreate) {
        return hrmsApi.createProjectMeeting(payload);
      }
      if (!existing) throw new Error("Meeting reference missing.");
      return hrmsApi.updateProjectMeeting(existing.id, payload);
    },
    onSuccess: () => onSaved(),
    onError: (error) => {
      setFormError(error instanceof Error ? error.message : "Unable to save discussion meeting.");
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    if (!title.trim()) {
      setFormError("Meeting title is required.");
      return;
    }
    if (!scheduledAt) {
      setFormError("Please select a discussion meeting date and time.");
      return;
    }
    mutation.mutate();
  }

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section role="dialog" aria-modal="true" className="my-auto w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
        <header className="flex items-start justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">
              Project discussion
            </span>
            <h2 className="mt-1 text-xl font-semibold text-slate-950">
              {isCreate ? "Schedule project discussion meeting" : "Edit discussion meeting"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close meeting modal"
            className="grid size-9 place-items-center rounded-full text-xl text-slate-400 hover:bg-slate-100"
          >
            ×
          </button>
        </header>

        <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-slate-700">Linked project</span>
            <select
              value={projectId}
              onChange={(event) => handleProjectSelection(event.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-500"
            >
              <option value="">General project discussion</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  [{project.category === ProjectCategory.UPCOMING ? "Upcoming" : "Assigned"}]{" "}
                  {project.title}
                </option>
              ))}
            </select>
          </label>

          <TextField
            label="Meeting title"
            placeholder="e.g. Set Design, Sound Check & Material Lock"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Meeting date & time"
              type="datetime-local"
              value={scheduledAt}
              onChange={(event) => setScheduledAt(event.target.value)}
              required
            />
            <TextField
              label="Duration (minutes)"
              type="number"
              min={10}
              max={480}
              value={String(durationMinutes)}
              onChange={(event) => setDurationMinutes(Number(event.target.value) || 30)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Location or meeting link"
              placeholder="https://meet.google.com/... or Studio Desk"
              value={locationOrLink}
              onChange={(event) => setLocationOrLink(event.target.value)}
            />
            {!isCreate && (
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-slate-700">Status</span>
                <select
                  value={status}
                  onChange={(event) => setStatus(event.target.value as ProjectMeetingStatus)}
                  className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-500"
                >
                  <option value={ProjectMeetingStatus.SCHEDULED}>Scheduled</option>
                  <option value={ProjectMeetingStatus.COMPLETED}>Completed</option>
                  <option value={ProjectMeetingStatus.CANCELLED}>Cancelled</option>
                </select>
              </label>
            )}
          </div>

          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-slate-700">Discussion agenda</span>
            <textarea
              rows={2}
              value={agenda}
              onChange={(event) => setAgenda(event.target.value)}
              placeholder="Camera angles, ASMR foley shots, resource gaps, curing timelines…"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            />
          </label>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-xs font-semibold text-slate-700">
              Participants ({participantUids.length} selected)
            </p>
            <div className="mt-2 grid max-h-36 gap-1.5 overflow-y-auto sm:grid-cols-2">
              {employees.map((emp) => {
                const checked = participantUids.includes(emp.uid);
                return (
                  <label
                    key={emp.uid}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs ${
                      checked
                        ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                        : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleParticipant(emp.uid)}
                      className="size-3.5 accent-emerald-700"
                    />
                    <span className="truncate">{emp.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {formError && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </p>
          )}

          <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : isCreate ? "Schedule meeting" : "Save changes"}
            </Button>
          </footer>
        </form>
      </section>
    </div>
  );
}
