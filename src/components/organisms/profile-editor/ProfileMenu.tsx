"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/atoms/Avatar";
import { DashboardModule } from "@/components/organisms/dashboard-navigation/types";
import { Permission, getRoleLabel, hasPermission } from "@/lib/permissions";
import { useRemoteConfig } from "@/lib/use-remote-config";
import { UserRole } from "@/lib/types/auth";
import type { Employee } from "@/lib/types/employee";
import type { ProfileEditorTab } from "./types";

export type ProfileMenuProps = {
  employee: Employee;
  isSigningOut: boolean;
  onEdit: (tab?: ProfileEditorTab) => void;
  onNavigate?: (module: DashboardModule, options?: { attendanceTab?: "attendance" | "leave" }) => void;
  onLogout: () => void;
};

export function ProfileMenu({ employee, isSigningOut, onEdit, onNavigate, onLogout }: ProfileMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const remoteConfig = useRemoteConfig(true);
  const roleLabel = employee.roles.includes(UserRole.SUPERADMIN) ? "Superadmin" : getRoleLabel(employee.roles);
  const isReadOnly = Boolean(employee.impersonatedBy);
  const attendanceEnabled = remoteConfig.isModuleEnabled(DashboardModule.ATTENDANCE);
  const reportsEnabled = remoteConfig.isModuleEnabled(DashboardModule.REPORTS);
  const canViewAttendance = attendanceEnabled && hasPermission(employee.roles, Permission.ATTENDANCE_VIEW_OWN);
  const canViewLeave = attendanceEnabled && hasPermission(employee.roles, Permission.LEAVE_VIEW_OWN);
  const canViewReports = reportsEnabled && hasPermission(employee.roles, Permission.REPORTS_VIEW_OWN);
  const canViewSettings = hasPermission(employee.roles, Permission.COMPANY_SETTINGS_VIEW);

  async function copyEmail() {
    try {
      await navigator.clipboard?.writeText(employee.email);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  }

  function openEditor(tab: ProfileEditorTab) {
    setIsOpen(false);
    onEdit(tab);
  }

  function navigateTo(module: DashboardModule, options?: { attendanceTab?: "attendance" | "leave" }) {
    setIsOpen(false);
    onNavigate?.(module, options);
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className="flex min-w-0 items-center gap-3 rounded-xl border border-transparent p-1.5 text-left transition hover:border-slate-200 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
      >
        <div className="relative">
          <Avatar name={employee.name} photoUrl={employee.photoUrl} className="size-9 ring-slate-100" />
          <span
            aria-hidden="true"
            className={`absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-white ${
              isReadOnly ? "bg-amber-500" : "bg-emerald-500"
            }`}
          />
        </div>
        <span className="hidden min-w-0 sm:block">
          <span className="block max-w-40 truncate text-sm font-medium text-slate-800">{employee.name}</span>
          <span className="block max-w-40 truncate text-xs text-slate-400">
            {employee.designation ? `${roleLabel} · ${employee.designation}` : roleLabel}
          </span>
        </span>
        <span className={`hidden text-xs text-slate-400 transition-transform sm:block ${isOpen ? "rotate-180" : ""}`} aria-hidden="true">
          ⌄
        </span>
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+10px)] z-40 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xl shadow-slate-900/10"
        >
          <div className="rounded-xl bg-[#f5f8f6] p-3.5">
            <div className="flex items-start gap-3">
              <Avatar name={employee.name} photoUrl={employee.photoUrl} className="size-12 shrink-0 ring-2 ring-white" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">{employee.name}</p>
                {employee.designation && (
                  <p className="truncate text-xs font-medium text-slate-600">{employee.designation}</p>
                )}
                <button
                  type="button"
                  onClick={() => void copyEmail()}
                  title="Copy work email"
                  className="mt-0.5 inline-flex max-w-full items-center gap-1.5 truncate text-xs text-slate-500 transition hover:text-emerald-700"
                >
                  <span className="truncate">{employee.email}</span>
                  <span className="shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                    {copiedEmail ? "Copied" : "Copy"}
                  </span>
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-800">
                {roleLabel}
              </span>
              {employee.employeeCode && (
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-slate-600">
                  {employee.employeeCode}
                </span>
              )}
              {isReadOnly && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-800">
                  Read-only
                </span>
              )}
            </div>

            {employee.shiftName && (
              <p className="mt-2.5 border-t border-emerald-900/10 pt-2 text-[11px] text-slate-600">
                Shift: <span className="font-semibold text-slate-800">{employee.shiftName}</span>
                {employee.shiftSchedule ? ` · ${employee.shiftSchedule}` : ""}
              </p>
            )}
          </div>

          <div className="mt-2 space-y-0.5">
            <p className="px-3 pb-1 pt-1 text-[10px] font-bold tracking-[0.16em] text-slate-400">ACCOUNT</p>
            <button
              type="button"
              role="menuitem"
              disabled={isReadOnly}
              onClick={() => openEditor("profile")}
              className="flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600" aria-hidden="true">
                ✎
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">Edit profile &amp; photo</span>
                <span className="block text-[11px] font-normal text-slate-400">Name, phone, and avatar</span>
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={isReadOnly}
              onClick={() => openEditor("security")}
              className="flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600" aria-hidden="true">
                ⛨
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">Security &amp; password</span>
                <span className="block text-[11px] font-normal text-slate-400">Update account password</span>
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => openEditor("account")}
              className="flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600" aria-hidden="true">
                🪪
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">Account &amp; shift details</span>
                <span className="block text-[11px] font-normal text-slate-400">Employee ID, roles, and shift</span>
              </span>
            </button>
          </div>

          {onNavigate && (canViewAttendance || canViewLeave || canViewReports || canViewSettings) && (
            <div className="mt-2 border-t border-slate-100 pt-2">
              <p className="px-3 pb-1 text-[10px] font-bold tracking-[0.16em] text-slate-400">QUICK ACCESS</p>
              <div className="grid grid-cols-2 gap-1 px-1">
                {canViewAttendance && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo(DashboardModule.ATTENDANCE, { attendanceTab: "attendance" })}
                    className="rounded-xl px-2.5 py-2 text-left text-xs font-medium text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-800"
                  >
                    ◷ My attendance
                  </button>
                )}
                {canViewLeave && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo(DashboardModule.ATTENDANCE, { attendanceTab: "leave" })}
                    className="rounded-xl px-2.5 py-2 text-left text-xs font-medium text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-800"
                  >
                    ✦ Request leave
                  </button>
                )}
                {canViewReports && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo(DashboardModule.REPORTS)}
                    className="rounded-xl px-2.5 py-2 text-left text-xs font-medium text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-800"
                  >
                    ⌁ My reports
                  </button>
                )}
                {canViewSettings && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo(DashboardModule.COMPANY_SETTINGS)}
                    className="rounded-xl px-2.5 py-2 text-left text-xs font-medium text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-800"
                  >
                    ⚙ Company
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="mt-2 border-t border-slate-100 pt-1.5">
            <button
              type="button"
              role="menuitem"
              disabled={isSigningOut}
              onClick={() => {
                setIsOpen(false);
                onLogout();
              }}
              className="flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="grid size-8 place-items-center rounded-lg bg-red-50 text-red-500" aria-hidden="true">
                ↪
              </span>
              <span>{isSigningOut ? "Signing out…" : "Log out"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
