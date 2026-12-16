"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Avatar } from "@/components/atoms/Avatar";
import { Button } from "@/components/atoms/Button";
import { ApiError, hrmsApi } from "@/lib/hrms-api";
import { getRoleLabel, Permission, hasPermission } from "@/lib/permissions";
import { UserRole } from "@/lib/types/auth";
import { EmployeeStatus, type Employee } from "@/lib/types/employee";

export function EmployeeDetailModal({
  employee,
  currentUid,
  canManageEmployees,
  canManageAdmins,
  canManageRoles,
  onClose,
}: {
  employee: Employee;
  currentUid: string;
  canManageEmployees: boolean;
  canManageAdmins: boolean;
  canManageRoles: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const isSelf = employee.uid === currentUid;
  const isSuperadmin = hasPermission(employee.roles, Permission.MANAGE_ROLES);

  const [name, setName] = useState(employee.name);
  const [phone, setPhone] = useState(employee.phone ?? "");
  const [designation, setDesignation] = useState(employee.designation ?? "");
  const [joiningDate, setJoiningDate] = useState(
    employee.joiningDate ? employee.joiningDate.slice(0, 10) : "",
  );
  const [status, setStatus] = useState<EmployeeStatus>(
    employee.status ?? EmployeeStatus.ACTIVE,
  );
  const [selectedShiftId, setSelectedShiftId] = useState(employee.shiftId ?? "");
  const [selectedRole, setSelectedRole] = useState<UserRole>(
    hasPermission(employee.roles, Permission.MANAGE_EMPLOYEES)
      ? UserRole.ADMIN
      : UserRole.EMPLOYEE,
  );

  const shiftsQuery = useQuery({
    queryKey: ["shifts"],
    queryFn: hrmsApi.shifts,
  });

  const refreshAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ["employees"] });
  };

  const saveEmployee = useMutation({
    mutationFn: async () => {
      const trimmedDesignation = designation.trim();
      const updated = await hrmsApi.updateEmployeeAdmin(employee.uid, {
        name: name.trim(),
        phone: phone.trim(),
        ...(trimmedDesignation ? { designation: trimmedDesignation } : {}),
        ...(joiningDate ? { joiningDate } : {}),
        ...(!isSelf ? { status } : {}),
      });

      const originalShiftId = employee.shiftId ?? "";
      if (selectedShiftId !== originalShiftId) {
        if (selectedShiftId) {
          await hrmsApi.assignEmployeeShift(selectedShiftId, employee.uid);
        } else {
          await hrmsApi.unassignEmployeeShift(employee.uid);
        }
      }

      const originalIsAdmin = hasPermission(employee.roles, Permission.MANAGE_EMPLOYEES);
      const nextIsAdmin = selectedRole === UserRole.ADMIN;
      if (canManageRoles && canManageAdmins && !isSuperadmin && originalIsAdmin !== nextIsAdmin) {
        await hrmsApi.updateEmployeeRoles(
          employee.uid,
          nextIsAdmin ? [UserRole.EMPLOYEE, UserRole.ADMIN] : [UserRole.EMPLOYEE],
        );
      }

      return updated;
    },
    onSuccess: async () => {
      await refreshAll();
      onClose();
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManageEmployees || !name.trim()) return;
    saveEmployee.mutate();
  }

  const activeShifts = (shiftsQuery.data ?? []).filter((shift) => shift.isActive);
  const inactive = status === EmployeeStatus.INACTIVE;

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
        aria-labelledby="employee-detail-title"
        className="my-auto w-full max-w-2xl rounded-3xl border border-white/70 bg-white p-6 shadow-2xl shadow-slate-950/20 sm:p-8"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-4">
            <Avatar name={employee.name} photoUrl={employee.photoUrl} className="size-14 ring-slate-100" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="employee-detail-title" className="text-xl font-semibold text-slate-950">
                  {employee.name}
                </h2>
                <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {getRoleLabel(employee.roles)}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    inactive ? "bg-slate-100 text-slate-500" : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  <span className={`size-1.5 rounded-full ${inactive ? "bg-slate-400" : "bg-emerald-500"}`} />
                  {inactive ? "Inactive" : "Active"}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {employee.employeeCode ? `${employee.employeeCode} · ` : ""}
                {employee.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close employee details"
            className="grid size-10 place-items-center rounded-full text-xl text-slate-500 transition hover:bg-slate-100"
          >
            ×
          </button>
        </header>

        <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Full name
              <input
                type="text"
                required
                disabled={!canManageEmployees}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Phone number
              <input
                type="tel"
                disabled={!canManageEmployees}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="Not provided"
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Designation
              <input
                type="text"
                disabled={!canManageEmployees}
                value={designation}
                onChange={(event) => setDesignation(event.target.value)}
                placeholder="e.g. Software Engineer"
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Joining date
              <input
                type="date"
                disabled={!canManageEmployees}
                value={joiningDate}
                onChange={(event) => setJoiningDate(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50"
              />
            </label>
          </div>

          <div className="grid gap-4 rounded-2xl bg-slate-50 p-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Assigned shift
              <select
                disabled={!canManageEmployees || shiftsQuery.isLoading}
                value={selectedShiftId}
                onChange={(event) => setSelectedShiftId(event.target.value)}
                className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm disabled:bg-slate-100"
              >
                <option value="">Default workspace schedule</option>
                {activeShifts.map((shift) => (
                  <option key={shift.id} value={shift.id}>
                    {shift.name} ({shift.clockIn} – {shift.clockOut})
                  </option>
                ))}
              </select>
            </label>

            {canManageRoles && canManageAdmins && !isSuperadmin ? (
              <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                Workspace role
                <select
                  value={selectedRole}
                  onChange={(event) => setSelectedRole(event.target.value as UserRole)}
                  className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value={UserRole.EMPLOYEE}>Employee</option>
                  <option value={UserRole.ADMIN}>Admin</option>
                </select>
              </label>
            ) : (
              <div className="grid gap-1.5 text-sm font-medium text-slate-700">
                <span>Workspace role</span>
                <div className="flex min-h-10 items-center rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-600">
                  {getRoleLabel(employee.roles)}
                </div>
              </div>
            )}

            {!isSelf && canManageEmployees && (
              <label className="grid gap-1.5 text-sm font-medium text-slate-700 sm:col-span-2">
                Account status
                <select
                  value={status}
                  onChange={(event) => setStatus(event.target.value as EmployeeStatus)}
                  className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value={EmployeeStatus.ACTIVE}>Active — full workspace access</option>
                  <option value={EmployeeStatus.INACTIVE}>Inactive — access suspended</option>
                </select>
              </label>
            )}
          </div>

          {saveEmployee.isError && (
            <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {saveEmployee.error instanceof ApiError
                ? saveEmployee.error.message
                : "Unable to save employee changes."}
            </p>
          )}

          <footer className="flex justify-end gap-3 border-t border-slate-100 pt-5">
            <Button type="button" variant="secondary" disabled={saveEmployee.isPending} onClick={onClose}>
              Cancel
            </Button>
            {canManageEmployees && (
              <Button type="submit" disabled={saveEmployee.isPending}>
                {saveEmployee.isPending ? "Saving…" : "Save changes"}
              </Button>
            )}
          </footer>
        </form>
      </section>
    </div>
  );
}
