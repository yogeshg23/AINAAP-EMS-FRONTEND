"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Avatar } from "@/components/atoms/Avatar";
import { Button } from "@/components/atoms/Button";
import { ApiError, hrmsApi } from "@/lib/hrms-api";
import { Permission, hasPermission } from "@/lib/permissions";
import type { Employee } from "@/lib/types/employee";
import {
  DEFAULT_LEAVE_QUOTAS,
  HalfDayPeriod,
  LeaveRequestStatus,
  LeaveType,
  type LeaveRequest,
  type LeaveRequestInput,
} from "@/lib/types/leave";
import { LeaveBalanceCards } from "./LeaveBalanceCards";
import { LeaveRequestForm } from "./LeaveRequestForm";
import { TeamLeaveBalancesPanel } from "./TeamLeaveBalancesPanel";

function displayDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

function employeeName(value: unknown): string {
  if (value && typeof value === "object" && "name" in value && typeof value.name === "string") {
    return value.name;
  }
  return "Employee";
}

function employeeMeta(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const code = "employeeCode" in value && typeof value.employeeCode === "string" ? value.employeeCode : null;
  const email = "email" in value && typeof value.email === "string" ? value.email : null;
  if (code && email) return `${code} · ${email}`;
  return code || email || null;
}

function belongsToEmployee(value: unknown, uid: string): boolean {
  return value !== null && typeof value === "object" && "uid" in value && value.uid === uid;
}

function computeDays(request: LeaveRequest): number {
  if (typeof request.totalDays === "number" && request.totalDays >= 0.5) return request.totalDays;
  if (request.isHalfDay) return 0.5;
  const start = new Date(request.startDate);
  const end = new Date(request.endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
  const startUtc = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const endUtc = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  return Math.max(1, Math.round((endUtc - startUtc) / 86_400_000) + 1);
}

function halfDayLabel(period?: HalfDayPeriod | null): string | null {
  if (period === HalfDayPeriod.FIRST_HALF) return "First half";
  if (period === HalfDayPeriod.SECOND_HALF) return "Second half";
  return null;
}

function leaveTypeLabel(leaveType: LeaveType): string {
  return DEFAULT_LEAVE_QUOTAS[leaveType]?.label ?? leaveType.replaceAll("-", " ");
}

function statusPillStyle(status: LeaveRequestStatus): { badge: string; dot: string } {
  if (status === LeaveRequestStatus.APPROVED) {
    return { badge: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" };
  }
  if (status === LeaveRequestStatus.REJECTED) {
    return { badge: "bg-rose-50 text-rose-700", dot: "bg-rose-500" };
  }
  if (status === LeaveRequestStatus.PENDING) {
    return { badge: "bg-amber-50 text-amber-800", dot: "bg-amber-500" };
  }
  return { badge: "bg-slate-100 text-slate-600", dot: "bg-slate-400" };
}

export function LeaveManagement({
  employee,
  embedded = false,
}: {
  employee: Employee;
  embedded?: boolean;
}) {
  const queryClient = useQueryClient();
  const canManageLeave = hasPermission(employee.roles, Permission.LEAVE_MANAGE);
  const canRequestLeave = hasPermission(employee.roles, Permission.LEAVE_APPLY);
  const isImpersonated = Boolean(employee.impersonatedBy);

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [activeTab, setActiveTab] = useState<"requests" | "team">("requests");
  const [statusFilter, setStatusFilter] = useState<"all" | LeaveRequestStatus>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | LeaveType>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [modalInitialType, setModalInitialType] = useState<LeaveType>(LeaveType.ANNUAL);
  const [editingRequest, setEditingRequest] = useState<LeaveRequest | null>(null);
  const [formKey, setFormKey] = useState(0);

  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  const balancesQuery = useQuery({
    queryKey: ["leave-balances", "mine", employee.uid, selectedYear],
    queryFn: () => hrmsApi.leaveBalances(selectedYear),
  });

  const requests = useQuery({
    queryKey: ["leave-requests", canManageLeave ? "all" : employee.uid],
    queryFn: hrmsApi.leaveRequests,
  });

  const refreshLeaveData = async () => {
    await queryClient.invalidateQueries({ queryKey: ["leave-requests"] });
    await queryClient.invalidateQueries({ queryKey: ["leave-balances"] });
  };

  const createRequest = useMutation({
    mutationFn: hrmsApi.createLeaveRequest,
    onSuccess: async () => {
      setIsFormModalOpen(false);
      setEditingRequest(null);
      setBannerSuccess("Leave request submitted for approval.");
      await refreshLeaveData();
    },
  });

  const updateRequest = useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<LeaveRequestInput> }) =>
      hrmsApi.updateLeaveRequest(id, input),
    onSuccess: async () => {
      setIsFormModalOpen(false);
      setEditingRequest(null);
      setBannerSuccess("Pending leave request updated.");
      await refreshLeaveData();
    },
  });

  const reviewRequest = useMutation({
    mutationFn: ({
      id,
      status,
      note,
    }: {
      id: string;
      status: LeaveRequestStatus.APPROVED | LeaveRequestStatus.REJECTED;
      note?: string;
    }) => hrmsApi.reviewLeaveRequest(id, status, note),
    onSuccess: async (_res, variables) => {
      setReviewingId(null);
      setReviewNote("");
      setBannerSuccess(
        variables.status === LeaveRequestStatus.APPROVED
          ? "Leave request approved and deducted from balance."
          : "Leave request rejected.",
      );
      await refreshLeaveData();
    },
  });

  const cancelRequest = useMutation({
    mutationFn: hrmsApi.cancelLeaveRequest,
    onSuccess: async (_res, id) => {
      if (editingRequest?._id === id) {
        setEditingRequest(null);
        setIsFormModalOpen(false);
      }
      setBannerSuccess("Leave request cancelled.");
      await refreshLeaveData();
    },
  });

  function openNewRequestModal(leaveType: LeaveType = LeaveType.ANNUAL) {
    setEditingRequest(null);
    setModalInitialType(leaveType);
    setFormKey((count) => count + 1);
    createRequest.reset();
    updateRequest.reset();
    setBannerSuccess(null);
    setIsFormModalOpen(true);
  }

  function openEditRequestModal(request: LeaveRequest) {
    setEditingRequest(request);
    setModalInitialType(request.leaveType);
    setFormKey((count) => count + 1);
    createRequest.reset();
    updateRequest.reset();
    setBannerSuccess(null);
    setIsFormModalOpen(true);
  }

  function closeModal() {
    setIsFormModalOpen(false);
    setEditingRequest(null);
    createRequest.reset();
    updateRequest.reset();
  }

  function handleFormSubmit(input: LeaveRequestInput) {
    if (editingRequest) {
      updateRequest.mutate({ id: editingRequest._id, input });
      return;
    }
    createRequest.mutate(input);
  }

  const allRequests = useMemo(() => requests.data ?? [], [requests.data]);
  const filteredRequests = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return allRequests.filter((request) => {
      if (statusFilter !== "all" && request.status !== statusFilter) return false;
      if (typeFilter !== "all" && request.leaveType !== typeFilter) return false;
      if (query) {
        const name = employeeName(request.employeeId).toLowerCase();
        const meta = (employeeMeta(request.employeeId) ?? "").toLowerCase();
        const reason = request.reason.toLowerCase();
        if (!name.includes(query) && !meta.includes(query) && !reason.includes(query)) {
          return false;
        }
      }
      return true;
    });
  }, [allRequests, searchQuery, statusFilter, typeFilter]);

  const statusCounts = useMemo(
    () => ({
      all: allRequests.length,
      [LeaveRequestStatus.PENDING]: allRequests.filter((r) => r.status === LeaveRequestStatus.PENDING).length,
      [LeaveRequestStatus.APPROVED]: allRequests.filter((r) => r.status === LeaveRequestStatus.APPROVED).length,
      [LeaveRequestStatus.REJECTED]: allRequests.filter((r) => r.status === LeaveRequestStatus.REJECTED).length,
      [LeaveRequestStatus.CANCELLED]: allRequests.filter((r) => r.status === LeaveRequestStatus.CANCELLED).length,
    }),
    [allRequests],
  );

  const pendingActionableCount = useMemo(
    () =>
      allRequests.filter(
        (r) =>
          r.status === LeaveRequestStatus.PENDING &&
          !belongsToEmployee(r.employeeId, employee.uid),
      ).length,
    [allRequests, employee.uid],
  );

  const modalError = createRequest.error || updateRequest.error;
  const listActionError = reviewRequest.error || cancelRequest.error;
  const yearOptions = [currentYear - 1, currentYear, currentYear + 1];

  return (
    <div className={embedded ? "mt-6" : "mx-auto w-full max-w-7xl px-5 py-9 sm:px-8 lg:px-10 lg:py-12"}>
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        {embedded ? (
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-950">
              {canManageLeave ? "Leave requests & balances" : "Leave & balances"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {canManageLeave
                ? "Review employee requests, manage team balances, and configure annual leave policies."
                : "Track your annual leave quotas, apply for full or half-day time off, and monitor approvals."}
            </p>
          </div>
        ) : (
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-emerald-700">TIME OFF</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
              {canManageLeave ? "Leave management" : "Leave & balances"}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-500">
              {canManageLeave
                ? "Review employee requests, manage team balances, and configure annual leave policies."
                : "Track your annual leave quotas, apply for full or half-day time off, and monitor approvals."}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-600 shadow-sm">
            <span>Year</span>
            <select
              value={selectedYear}
              onChange={(event) => setSelectedYear(Number(event.target.value))}
              className="bg-transparent font-semibold text-slate-900 focus:outline-none"
            >
              {yearOptions.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </label>

          {canManageLeave && (
            <div className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setActiveTab("requests")}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  activeTab === "requests"
                    ? "bg-emerald-700 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Requests & my balance
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("team")}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  activeTab === "team"
                    ? "bg-emerald-700 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Team & policy
              </button>
            </div>
          )}

          {canRequestLeave && !isImpersonated && activeTab === "requests" && (
            <Button type="button" onClick={() => openNewRequestModal(LeaveType.ANNUAL)}>
              ＋ Request leave
            </Button>
          )}
        </div>
      </div>

      {activeTab === "team" && canManageLeave ? (
        <TeamLeaveBalancesPanel year={selectedYear} readOnly={isImpersonated} />
      ) : (
        <>
          <LeaveBalanceCards
            report={balancesQuery.data}
            isLoading={balancesQuery.isLoading}
            isError={balancesQuery.isError}
            canApply={canRequestLeave && !isImpersonated}
            onQuickApply={(type) => openNewRequestModal(type)}
          />

          {bannerSuccess && (
            <div
              role="status"
              className="mt-6 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
            >
              <span>{bannerSuccess}</span>
              <button
                type="button"
                onClick={() => setBannerSuccess(null)}
                aria-label="Dismiss notification"
                className="text-emerald-700 hover:text-emerald-950"
              >
                ×
              </button>
            </div>
          )}

          {listActionError && (
            <p role="alert" className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {listActionError instanceof ApiError
                ? listActionError.message
                : "Unable to update the leave request."}
            </p>
          )}

          {canManageLeave && pendingActionableCount > 0 && statusFilter !== LeaveRequestStatus.PENDING && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-5 py-3.5">
              <div className="flex items-center gap-2.5 text-sm text-amber-950">
                <span className="size-2 rounded-full bg-amber-500" />
                <span>
                  <strong>{pendingActionableCount}</strong> employee{" "}
                  {pendingActionableCount === 1 ? "request awaits" : "requests await"} your review.
                </span>
              </div>
              <Button
                type="button"
                variant="secondary"
                className="min-h-9 px-3.5 text-xs"
                onClick={() => setStatusFilter(LeaveRequestStatus.PENDING)}
              >
                Review pending →
              </Button>
            </div>
          )}

          <section className="mt-7 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-slate-900">
                    {canManageLeave ? "Leave requests" : "My leave history"}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {canManageLeave
                      ? "Approve or reject requests with optional notes. Approved durations deduct from employee balances."
                      : "Track status, edit pending requests, or cancel before approval."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter by leave type"
                    value={typeFilter}
                    onChange={(event) => setTypeFilter(event.target.value as "all" | LeaveType)}
                    className="min-h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
                  >
                    <option value="all">All categories</option>
                    {Object.values(LeaveType).map((type) => (
                      <option key={type} value={type}>
                        {leaveTypeLabel(type)}
                      </option>
                    ))}
                  </select>
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder={canManageLeave ? "Search employee or reason…" : "Search reason…"}
                    className="min-h-9 rounded-xl border border-slate-200 px-3 text-xs text-slate-800 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10 sm:w-56"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { key: "all", label: "All" },
                    { key: LeaveRequestStatus.PENDING, label: "Pending" },
                    { key: LeaveRequestStatus.APPROVED, label: "Approved" },
                    { key: LeaveRequestStatus.REJECTED, label: "Rejected" },
                    { key: LeaveRequestStatus.CANCELLED, label: "Cancelled" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                      statusFilter === tab.key
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                    }`}
                  >
                    {tab.label} ({statusCounts[tab.key]})
                  </button>
                ))}
              </div>
            </div>

            {requests.isLoading ? (
              <div className="grid min-h-48 place-items-center text-sm text-slate-500">
                Loading leave requests…
              </div>
            ) : requests.isError ? (
              <p role="alert" className="p-6 text-sm text-rose-600">
                Unable to load leave requests.
              </p>
            ) : !filteredRequests.length ? (
              <div className="grid min-h-52 place-items-center px-6 py-10 text-center">
                <div>
                  <span
                    className="mx-auto grid size-12 place-items-center rounded-2xl bg-emerald-50 text-xl text-emerald-700"
                    aria-hidden="true"
                  >
                    ▦
                  </span>
                  <p className="mt-4 text-sm font-semibold text-slate-900">
                    {allRequests.length ? "No matching requests" : "No leave requests yet"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {allRequests.length
                      ? "Try clearing your status or category filters."
                      : "Submit a full-day or half-day leave request whenever you need time off."}
                  </p>
                  {canRequestLeave && !isImpersonated && !allRequests.length && (
                    <Button
                      type="button"
                      className="mt-4 min-h-9 px-4 text-xs"
                      onClick={() => openNewRequestModal(LeaveType.ANNUAL)}
                    >
                      Request time off
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {filteredRequests.map((request) => {
                  const isOwn = belongsToEmployee(request.employeeId, employee.uid);
                  const days = computeDays(request);
                  const empName = employeeName(request.employeeId);
                  const meta = employeeMeta(request.employeeId);
                  const isReviewOpen = reviewingId === request._id;
                  const statusTone = statusPillStyle(request.status);
                  const singleDay = request.startDate.slice(0, 10) === request.endDate.slice(0, 10);

                  return (
                    <li key={request._id} className="p-5 transition hover:bg-slate-50/40 sm:px-6">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex min-w-0 gap-3.5">
                          {canManageLeave && (
                            <Avatar name={empName} className="mt-0.5 hidden size-10 text-xs sm:inline-flex" />
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              {canManageLeave && (
                                <span className="font-semibold text-slate-900">{empName}</span>
                              )}
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                                {leaveTypeLabel(request.leaveType)}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${statusTone.badge}`}
                              >
                                <span className={`size-1.5 rounded-full ${statusTone.dot}`} />
                                {request.status}
                              </span>
                              <span className="rounded-full bg-emerald-50/80 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                                {days} {days === 1 ? "day" : "days"}
                              </span>
                              {(request.sandwichDays ?? 0) > 0 && (
                                <span
                                  title={request.sandwichDates?.join(", ") || "Includes sandwiched weekly off day(s)"}
                                  className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800"
                                >
                                  +{request.sandwichDays} sandwich
                                </span>
                              )}
                              {request.isHalfDay && (
                                <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
                                  {halfDayLabel(request.halfDayPeriod) ?? "Half day"}
                                </span>
                              )}
                            </div>

                            {canManageLeave && meta && (
                              <p className="mt-1 text-xs text-slate-400">{meta}</p>
                            )}

                            <p className="mt-1.5 text-sm font-medium text-slate-800">
                              {singleDay
                                ? displayDate(request.startDate)
                                : `${displayDate(request.startDate)} – ${displayDate(request.endDate)}`}
                            </p>
                            <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                              {request.reason}
                            </p>

                            {request.reviewNote && (
                              <p className="mt-2.5 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                                <strong className="text-slate-800">Reviewer note:</strong> {request.reviewNote}
                              </p>
                            )}
                          </div>
                        </div>

                        {!isImpersonated && (
                          <div className="flex shrink-0 flex-wrap gap-2">
                            {canManageLeave && !isOwn && request.status === LeaveRequestStatus.PENDING && (
                              <>
                                {isReviewOpen ? (
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    className="min-h-9 px-3.5 text-xs"
                                    onClick={() => {
                                      setReviewingId(null);
                                      setReviewNote("");
                                    }}
                                  >
                                    Close
                                  </Button>
                                ) : (
                                  <>
                                    <Button
                                      type="button"
                                      variant="secondary"
                                      className="min-h-9 px-3.5 text-xs"
                                      disabled={reviewRequest.isPending}
                                      onClick={() => {
                                        setReviewingId(request._id);
                                        setReviewNote("");
                                      }}
                                    >
                                      Review
                                    </Button>
                                    <Button
                                      type="button"
                                      className="min-h-9 px-4 text-xs"
                                      disabled={reviewRequest.isPending}
                                      onClick={() =>
                                        reviewRequest.mutate({
                                          id: request._id,
                                          status: LeaveRequestStatus.APPROVED,
                                        })
                                      }
                                    >
                                      Approve
                                    </Button>
                                  </>
                                )}
                              </>
                            )}

                            {canRequestLeave && isOwn && request.status === LeaveRequestStatus.PENDING && (
                              <>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  className="min-h-9 px-3.5 text-xs"
                                  disabled={cancelRequest.isPending || updateRequest.isPending}
                                  onClick={() => openEditRequestModal(request)}
                                >
                                  Edit
                                </Button>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  className="min-h-9 px-3.5 text-xs text-rose-700 hover:bg-rose-50"
                                  disabled={cancelRequest.isPending}
                                  onClick={() => cancelRequest.mutate(request._id)}
                                >
                                  Cancel
                                </Button>
                              </>
                            )}
                          </div>
                        )}
                      </div>

                      {isReviewOpen && !isImpersonated && (
                        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-end">
                          <label className="grid flex-1 gap-1.5 text-xs font-medium text-slate-700">
                            Review note (optional)
                            <input
                              type="text"
                              maxLength={1000}
                              value={reviewNote}
                              onChange={(event) => setReviewNote(event.target.value)}
                              placeholder="Add approval context or reason for rejection"
                              className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
                            />
                          </label>
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              variant="secondary"
                              className="min-h-10 px-4 text-xs text-rose-700 hover:bg-rose-50"
                              disabled={reviewRequest.isPending}
                              onClick={() =>
                                reviewRequest.mutate({
                                  id: request._id,
                                  status: LeaveRequestStatus.REJECTED,
                                  note: reviewNote,
                                })
                              }
                            >
                              Reject
                            </Button>
                            <Button
                              type="button"
                              className="min-h-10 px-4 text-xs"
                              disabled={reviewRequest.isPending}
                              onClick={() =>
                                reviewRequest.mutate({
                                  id: request._id,
                                  status: LeaveRequestStatus.APPROVED,
                                  note: reviewNote,
                                })
                              }
                            >
                              Approve
                            </Button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      {isFormModalOpen && canRequestLeave && !isImpersonated && (
        <LeaveRequestForm
          key={`${editingRequest?._id ?? "new"}-${formKey}`}
          balances={balancesQuery.data?.balances ?? []}
          sandwichPolicy={balancesQuery.data?.sandwichPolicy}
          editingRequest={editingRequest}
          initialLeaveType={modalInitialType}
          isSubmitting={createRequest.isPending || updateRequest.isPending}
          errorMessage={
            modalError
              ? modalError instanceof ApiError
                ? modalError.message
                : "Unable to save the leave request."
              : null
          }
          onSubmit={handleFormSubmit}
          onClose={closeModal}
        />
      )}
    </div>
  );
}
