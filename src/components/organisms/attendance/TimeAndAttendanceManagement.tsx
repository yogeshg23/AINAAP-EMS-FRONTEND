"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AttendanceManagement } from "@/components/organisms/attendance/AttendanceManagement";
import { LeaveManagement } from "@/components/organisms/leave/LeaveManagement";
import { hrmsApi } from "@/lib/hrms-api";
import { Permission, hasPermission } from "@/lib/permissions";
import type { Employee } from "@/lib/types/employee";
import { LeaveRequestStatus } from "@/lib/types/leave";

export function TimeAndAttendanceManagement({
  employee,
  initialTab = "attendance",
}: {
  employee: Employee;
  initialTab?: "attendance" | "leave";
}) {
  const [activeTab, setActiveTab] = useState<"attendance" | "leave">(initialTab);
  const canManageLeave = hasPermission(employee.roles, Permission.LEAVE_MANAGE);
  const canViewLeave = hasPermission(employee.roles, Permission.LEAVE_VIEW_OWN);

  const leavesQuery = useQuery({
    queryKey: ["leave-requests", canManageLeave ? "all" : employee.uid],
    queryFn: hrmsApi.leaveRequests,
    enabled: canViewLeave,
  });

  const pendingLeaves = (leavesQuery.data ?? []).filter(
    (l) => l.status === LeaveRequestStatus.PENDING,
  ).length;

  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-9 sm:px-8 lg:px-10 lg:py-12">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-emerald-700">
            TIME & ATTENDANCE
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
            Attendance & leave
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-500">
            Review attendance logs, request or approve attendance corrections, and manage leave balances and time-off requests.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Attendance and leave modules"
          className="inline-flex w-fit flex-wrap rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "attendance"}
            onClick={() => setActiveTab("attendance")}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "attendance"
                ? "bg-emerald-700 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Attendance
          </button>
          {canViewLeave && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "leave"}
              onClick={() => setActiveTab("leave")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                activeTab === "leave"
                  ? "bg-emerald-700 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span>Leave & balances</span>
              {pendingLeaves > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    activeTab === "leave"
                      ? "bg-white/20 text-white"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {pendingLeaves}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {activeTab === "attendance" && <AttendanceManagement employee={employee} embedded />}
      {activeTab === "leave" && canViewLeave && <LeaveManagement employee={employee} embedded />}
    </div>
  );
}
