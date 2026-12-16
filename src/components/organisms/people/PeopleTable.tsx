"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Avatar } from "@/components/atoms/Avatar";
import { Button } from "@/components/atoms/Button";
import { EmployeeInviteDialog } from "@/components/organisms/employee-invite/EmployeeInviteDialog";
import { ApiError, hrmsApi } from "@/lib/hrms-api";
import { getRoleLabel } from "@/lib/permissions";
import { UserRole } from "@/lib/types/auth";
import { EmployeeStatus, type Employee } from "@/lib/types/employee";
import { EmployeeDetailModal } from "./EmployeeDetailModal";
import { OnboardEmployeeModal } from "./OnboardEmployeeModal";

function formatDate(value: string | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function roleLabel(employee: Employee): string {
  return getRoleLabel(employee.roles);
}

function csvCell(value: string | null | undefined): string {
  const str = value ?? "";
  return `"${str.replaceAll('"', '""')}"`;
}

function exportDirectoryCsv(employees: Employee[]) {
  const headers = [
    "Employee ID",
    "Name",
    "Email",
    "Phone",
    "Role",
    "Designation",
    "Shift",
    "Joining Date",
    "Status",
  ];
  const rows = employees.map((emp) => [
    emp.employeeCode ?? "",
    emp.name,
    emp.email,
    emp.phone ?? "",
    roleLabel(emp),
    emp.designation ?? "",
    emp.shiftName ? `${emp.shiftName}${emp.shiftSchedule ? ` (${emp.shiftSchedule})` : ""}` : "Default schedule",
    emp.joiningDate ? emp.joiningDate.slice(0, 10) : "",
    emp.status ?? EmployeeStatus.ACTIVE,
  ]);
  const csv = [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "ainaap-people-directory.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function PeopleTable({
  canManageEmployees,
  canManageAdmins,
  canManageRoles,
  currentUid,
}: {
  canManageEmployees: boolean;
  canManageAdmins: boolean;
  canManageRoles: boolean;
  currentUid: string;
}) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | EmployeeStatus>("all");
  const [roleFilter, setRoleFilter] = useState<"all" | UserRole>("all");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);
  const [isOnboardModalOpen, setIsOnboardModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);

  const people = useQuery({
    queryKey: ["employees", "directory"],
    queryFn: hrmsApi.employees,
  });

  const deactivate = useMutation({
    mutationFn: hrmsApi.deactivateEmployee,
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ["employees"] }),
  });

  const reactivate = useMutation({
    mutationFn: (uid: string) =>
      hrmsApi.updateEmployeeAdmin(uid, { status: EmployeeStatus.ACTIVE }),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ["employees"] }),
  });

  const allPeople = useMemo(
    () => (people.data ?? []).filter((employee) => !employee.roles.includes(UserRole.SUPERADMIN)),
    [people.data],
  );

  const filteredPeople = useMemo(() => {
    const query = search.trim().toLowerCase();
    return allPeople.filter((employee) => {
      const empStatus = employee.status ?? EmployeeStatus.ACTIVE;
      if (statusFilter !== "all" && empStatus !== statusFilter) return false;
      if (roleFilter !== "all" && !employee.roles.includes(roleFilter)) return false;
      if (query) {
        const matches = [
          employee.name,
          employee.email,
          employee.employeeCode,
          employee.designation,
          employee.phone,
          employee.shiftName,
        ].some((value) => value?.toLowerCase().includes(query));
        if (!matches) return false;
      }
      return true;
    });
  }, [allPeople, roleFilter, search, statusFilter]);

  const activeCount = useMemo(
    () => allPeople.filter((employee) => employee.status !== EmployeeStatus.INACTIVE).length,
    [allPeople],
  );
  const inactiveCount = allPeople.length - activeCount;
  const adminCount = useMemo(
    () =>
      allPeople.filter(
        (employee) =>
          employee.roles.includes(UserRole.ADMIN) ||
          employee.roles.includes(UserRole.SUPERADMIN),
      ).length,
    [allPeople],
  );
  const shiftAssignedCount = useMemo(
    () => allPeople.filter((employee) => Boolean(employee.shiftId)).length,
    [allPeople],
  );

  const mutationError = deactivate.error || reactivate.error;

  return (
    <div>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-emerald-700">
            WORKSPACE DIRECTORY
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">People</h1>
          <p className="mt-2 text-sm text-slate-500">
            Manage employee profiles, shift assignments, workspace roles, and onboarding.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {allPeople.length > 0 && (
            <Button
              type="button"
              variant="secondary"
              className="min-h-10 px-4 text-xs"
              onClick={() => exportDirectoryCsv(filteredPeople)}
            >
              ↓ Export CSV
            </Button>
          )}
          {canManageEmployees && (
            <>
              <Button
                type="button"
                variant="secondary"
                className="min-h-10 px-4 text-xs"
                onClick={() => setIsInviteDialogOpen(true)}
              >
                Invite via email
              </Button>
              <Button
                type="button"
                className="min-h-10 px-4 text-xs"
                onClick={() => setIsOnboardModalOpen(true)}
              >
                ＋ Add employee
              </Button>
            </>
          )}
        </div>
      </div>

      <section aria-label="Workforce summary" className="mt-7 rounded-3xl bg-[#102c28] p-6 text-white shadow-sm sm:p-7">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <span className="text-[11px] font-semibold tracking-[0.16em] text-emerald-300">
              DIRECTORY OVERVIEW
            </span>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              {people.isLoading ? "Loading team…" : `${activeCount} active team members`}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Click any employee to edit profile details, assign shifts, or manage workspace status.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-white/10 px-4 py-3">
              <p className="text-[11px] text-emerald-200">Total records</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">{allPeople.length}</p>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-3">
              <p className="text-[11px] text-emerald-200">Admins & Leads</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">{adminCount}</p>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-3">
              <p className="text-[11px] text-emerald-200">Custom shifts</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">{shiftAssignedCount}</p>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-3">
              <p className="text-[11px] text-amber-200">Inactive</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">{inactiveCount}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-7 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-4 sm:px-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <label className="relative block w-full lg:max-w-sm">
              <span className="sr-only">Search people</span>
              <span
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              >
                ⌕
              </span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, email, ID, designation, or shift"
                className="min-h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by role"
                value={roleFilter}
                onChange={(event) => setRoleFilter(event.target.value as "all" | UserRole)}
                className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
              >
                <option value="all">All roles</option>
                <option value={UserRole.ADMIN}>Admin</option>
                <option value={UserRole.EMPLOYEE}>Employee</option>
              </select>

              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    viewMode === "table" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
                  }`}
                >
                  Table
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("cards")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    viewMode === "cards" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
                  }`}
                >
                  Cards
                </button>
              </div>
              {people.isFetching && <span className="text-xs text-slate-400">Refreshing…</span>}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: "all", label: `All (${allPeople.length})` },
                { key: EmployeeStatus.ACTIVE, label: `Active (${activeCount})` },
                { key: EmployeeStatus.INACTIVE, label: `Inactive (${inactiveCount})` },
              ] as const
            ).map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setStatusFilter(pill.key)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  statusFilter === pill.key
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {people.isLoading ? (
          <div className="grid min-h-64 place-items-center text-sm text-slate-500">
            Loading people…
          </div>
        ) : people.isError ? (
          <div className="grid min-h-64 place-items-center px-6 text-center">
            <div>
              <p className="text-sm font-semibold text-slate-800">Unable to load people</p>
              <p className="mt-1 text-xs text-slate-500">Check your connection and try again.</p>
            </div>
          </div>
        ) : filteredPeople.length === 0 ? (
          <div className="grid min-h-64 place-items-center px-6 text-center">
            <div>
              <p className="text-sm font-semibold text-slate-800">
                {search || statusFilter !== "all" || roleFilter !== "all"
                  ? "No people match the current filter"
                  : "No employees onboarded yet"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {search || statusFilter !== "all" || roleFilter !== "all"
                  ? "Try clearing your search or status filter."
                  : "Use Invite via email or Add employee to build your directory."}
              </p>
            </div>
          </div>
        ) : viewMode === "cards" ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6 xl:grid-cols-3">
            {filteredPeople.map((employee) => {
              const inactive = employee.status === EmployeeStatus.INACTIVE;
              return (
                <article
                  key={employee.uid}
                  className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                    inactive ? "border-slate-100 bg-slate-50/70 opacity-75" : "border-slate-200 bg-white hover:border-emerald-200"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar
                          name={employee.name}
                          photoUrl={employee.photoUrl}
                          className="ring-slate-100"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">{employee.name}</p>
                          <p className="truncate text-xs text-slate-500">{employee.email}</p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          inactive ? "bg-slate-200 text-slate-600" : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        <span
                          className={`size-1.5 rounded-full ${inactive ? "bg-slate-400" : "bg-emerald-500"}`}
                        />
                        {inactive ? "Inactive" : "Active"}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          Role & ID
                        </p>
                        <p className="mt-0.5 font-medium text-slate-800">
                          {roleLabel(employee)} · {employee.employeeCode || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          Joined
                        </p>
                        <p className="mt-0.5 font-medium text-slate-800">
                          {formatDate(employee.joiningDate)}
                        </p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          Designation & Shift
                        </p>
                        <p className="mt-0.5 truncate text-slate-700">
                          {employee.designation || "No designation"} ·{" "}
                          {employee.shiftName ?? "Default schedule"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-3">
                    <Button
                      type="button"
                      variant="secondary"
                      className="min-h-8 px-3 text-xs"
                      onClick={() => setSelectedEmployee(employee)}
                    >
                      Manage
                    </Button>
                    {canManageEmployees && inactive && (
                      <Button
                        type="button"
                        className="min-h-8 px-3 text-xs"
                        disabled={reactivate.isPending}
                        onClick={() => reactivate.mutate(employee.uid)}
                      >
                        Reactivate
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] border-collapse text-left">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                  <th className="px-6 py-3.5">Employee</th>
                  <th className="px-4 py-3.5">ID</th>
                  <th className="px-4 py-3.5">Role</th>
                  <th className="px-4 py-3.5">Designation</th>
                  <th className="px-4 py-3.5">Shift</th>
                  <th className="px-4 py-3.5">Joined</th>
                  <th className="px-4 py-3.5">Status</th>
                  {(canManageEmployees || canManageRoles) && <th className="px-6 py-3.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPeople.map((employee) => {
                  const inactive = employee.status === EmployeeStatus.INACTIVE;
                  return (
                    <tr key={employee.uid} className="transition hover:bg-slate-50/60">
                      <td className="px-6 py-4">
                        <button
                          type="button"
                          onClick={() => setSelectedEmployee(employee)}
                          className="flex items-center gap-3 text-left transition hover:text-emerald-700"
                        >
                          <Avatar
                            name={employee.name}
                            photoUrl={employee.photoUrl}
                            className="ring-slate-100"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {employee.name}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-slate-500">
                              {employee.email}
                            </p>
                          </div>
                        </button>
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-600">
                        {employee.employeeCode || "—"}
                      </td>
                      <td className="px-4 py-4">
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                          {roleLabel(employee)}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-600">
                        {employee.designation || "—"}
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-600">
                        {employee.shiftName ? (
                          <div>
                            <p className="font-semibold text-slate-800">{employee.shiftName}</p>
                            {employee.shiftSchedule && (
                              <p className="text-[11px] text-slate-400">{employee.shiftSchedule}</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">Default</span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-600">
                        {formatDate(employee.joiningDate)}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-semibold ${
                            inactive ? "bg-slate-100 text-slate-500" : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          <span
                            className={`size-1.5 rounded-full ${inactive ? "bg-slate-400" : "bg-emerald-500"}`}
                          />
                          {inactive ? "Inactive" : "Active"}
                        </span>
                      </td>
                      {(canManageEmployees || canManageRoles) && (
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              type="button"
                              variant="secondary"
                              className="min-h-9 px-3 text-xs"
                              onClick={() => setSelectedEmployee(employee)}
                            >
                              Manage
                            </Button>
                            {canManageEmployees && !inactive && employee.uid !== currentUid && (
                              <Button
                                type="button"
                                variant="secondary"
                                disabled={deactivate.isPending}
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Deactivate ${employee.name}? They will lose access to the workspace.`,
                                    )
                                  ) {
                                    deactivate.mutate(employee.uid);
                                  }
                                }}
                                className="min-h-9 px-3 text-xs text-rose-700 hover:bg-rose-50"
                              >
                                Deactivate
                              </Button>
                            )}
                            {canManageEmployees && inactive && (
                              <Button
                                type="button"
                                className="min-h-9 px-3 text-xs"
                                disabled={reactivate.isPending}
                                onClick={() => reactivate.mutate(employee.uid)}
                              >
                                Reactivate
                              </Button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {mutationError && (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {mutationError instanceof ApiError
            ? mutationError.message
            : "Unable to update this employee."}
        </p>
      )}

      {isInviteDialogOpen && (
        <EmployeeInviteDialog
          canAssignRoles={canManageRoles}
          onClose={() => setIsInviteDialogOpen(false)}
        />
      )}

      {isOnboardModalOpen && (
        <OnboardEmployeeModal onClose={() => setIsOnboardModalOpen(false)} />
      )}

      {selectedEmployee && (
        <EmployeeDetailModal
          key={selectedEmployee.uid}
          employee={selectedEmployee}
          currentUid={currentUid}
          canManageEmployees={canManageEmployees}
          canManageAdmins={canManageAdmins}
          canManageRoles={canManageRoles}
          onClose={() => setSelectedEmployee(null)}
        />
      )}
    </div>
  );
}
