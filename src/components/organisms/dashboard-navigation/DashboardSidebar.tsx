"use client";

import { useState, useSyncExternalStore } from "react";
import { Permission, hasPermission } from "@/lib/permissions";
import {
  DashboardModule,
  type DashboardNavigationItem,
  type DashboardSidebarProps,
} from "./types";

const SIDEBAR_STORAGE_KEY = "hrms_sidebar_collapsed";
const SIDEBAR_EVENT = "hrms-sidebar-collapsed-change";

const navigationItems: DashboardNavigationItem[] = [
  {
    module: DashboardModule.OVERVIEW,
    label: "Overview",
    icon: "◫",
    description: "Your workspace at a glance.",
  },
  {
    module: DashboardModule.PEOPLE,
    label: "People",
    icon: "♧",
    description: "Employee directory and profile management.",
    requiredPermission: Permission.MANAGE_EMPLOYEES,
  },
  {
    module: DashboardModule.ATTENDANCE,
    label: "Attendance & leave",
    icon: "◷",
    description:
      "Clock-in, attendance logs, corrections, leave balances, and approvals.",
    requiredPermission: Permission.ATTENDANCE_VIEW_OWN,
  },
  {
    module: DashboardModule.SHIFTS,
    label: "Shifts",
    icon: "◔",
    description: "Configure work hours, breaks, and weekly schedules.",
    requiredPermission: Permission.MANAGE_SHIFTS,
  },
  {
    module: DashboardModule.REPORTS,
    label: "Reports",
    icon: "⌁",
    description: "People, attendance, and leave reporting.",
    requiredPermission: Permission.REPORTS_VIEW_OWN,
  },
  {
    module: DashboardModule.COMPANY_SETTINGS,
    label: "Company settings",
    icon: "⚙",
    description: "Company profile and workspace configuration.",
    requiredPermission: Permission.COMPANY_SETTINGS_VIEW,
  },
  {
    module: DashboardModule.PROJECTS,
    label: "Projects",
    icon: "▤",
    description:
      "Assigned projects, upcoming pipeline, and discussion meetings.",
    requiredPermission: Permission.PROJECTS_VIEW,
  },
];

function ModuleIcon({ module }: { module: DashboardModule }) {
  switch (module) {
    case DashboardModule.OVERVIEW:
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-[18px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="7" height="9" rx="1.5" />
          <rect x="14" y="3" width="7" height="5" rx="1.5" />
          <rect x="14" y="12" width="7" height="9" rx="1.5" />
          <rect x="3" y="16" width="7" height="5" rx="1.5" />
        </svg>
      );
    case DashboardModule.PEOPLE:
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-[18px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case DashboardModule.ATTENDANCE:
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-[18px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case DashboardModule.SHIFTS:
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-[18px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      );
    case DashboardModule.REPORTS:
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-[18px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 3v18h18" />
          <path d="M18 17V9M13 17V5M8 17v-3" />
        </svg>
      );
    case DashboardModule.COMPANY_SETTINGS:
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-[18px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
      );
    case DashboardModule.PROJECTS:
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-[18px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
          <path d="M8 13h8M8 16h5" />
        </svg>
      );
    case DashboardModule.LEAVE_BALANCE:
    default:
      return (
        <svg
          viewBox="0 0 24 24"
          className="size-[18px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <path d="M8 2v4M16 2v4M3 10h18M9 15l2 2 4-4" />
        </svg>
      );
  }
}

function subscribeCollapsed(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const handleChange = () => callback();
  window.addEventListener("storage", handleChange);
  window.addEventListener(SIDEBAR_EVENT, handleChange);
  return () => {
    window.removeEventListener("storage", handleChange);
    window.removeEventListener(SIDEBAR_EVENT, handleChange);
  };
}

function readCollapsedSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function DashboardSidebar({
  activeModule,
  roles,
  isModuleEnabled,
  onSelect,
}: DashboardSidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const desktopCollapsed = useSyncExternalStore(
    subscribeCollapsed,
    readCollapsedSnapshot,
    () => false,
  );
  const items = navigationItems.filter(
    (item) =>
      (!isModuleEnabled || isModuleEnabled(item.module)) &&
      (!item.requiredPermission || hasPermission(roles, item.requiredPermission)),
  );

  function selectModule(module: DashboardModule) {
    onSelect(module);
    setMobileOpen(false);
  }

  function toggleDesktopCollapsed() {
    try {
      window.localStorage.setItem(
        SIDEBAR_STORAGE_KEY,
        desktopCollapsed ? "0" : "1",
      );
      window.dispatchEvent(new Event(SIDEBAR_EVENT));
    } catch {
      // Ignore storage failures in restricted browser contexts.
    }
  }

  return (
    <aside
      className={`w-full shrink-0 border-b border-slate-200 bg-white transition-[width] duration-200 ease-in-out lg:sticky lg:top-[76px] lg:h-[calc(100vh-76px)] lg:overflow-y-auto lg:border-b-0 lg:border-r ${
        desktopCollapsed ? "lg:w-[82px]" : "lg:w-64"
      }`}
    >
      <div
        className={`px-4 py-4 lg:py-6 ${desktopCollapsed ? "lg:px-3" : "lg:px-5"}`}
      >
        <button
          type="button"
          className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-left text-sm font-semibold text-slate-700 lg:hidden"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((open) => !open)}
        >
          <span>
            {mobileOpen ? "Close navigation" : "Workspace navigation"}
          </span>
          <span aria-hidden="true">{mobileOpen ? "×" : "☰"}</span>
        </button>

        <div
          className={`${mobileOpen ? "block" : "hidden"} mt-4 lg:mt-0 lg:block`}
        >
          <div
            className={`mb-3 hidden items-center lg:flex ${desktopCollapsed ? "justify-center" : "justify-between px-2"}`}
          >
            {!desktopCollapsed && (
              <p className="text-[10px] font-bold tracking-[0.18em] text-slate-400">
                WORKSPACE
              </p>
            )}
            <button
              type="button"
              onClick={toggleDesktopCollapsed}
              aria-expanded={!desktopCollapsed}
              aria-label={
                desktopCollapsed
                  ? "Expand navigation menu"
                  : "Collapse navigation menu"
              }
              title={
                desktopCollapsed ? "Expand navigation" : "Collapse navigation"
              }
              className="grid size-8 place-items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <svg
                viewBox="0 0 24 24"
                className="size-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {desktopCollapsed ? (
                  <>
                    <path d="m13 17 5-5-5-5" />
                    <path d="m6 17 5-5-5-5" />
                  </>
                ) : (
                  <>
                    <path d="m11 17-5-5 5-5" />
                    <path d="m18 17-5-5 5-5" />
                  </>
                )}
              </svg>
            </button>
          </div>

          <nav
            aria-label="Workspace modules"
            className="grid gap-1 sm:grid-cols-2 lg:grid-cols-1"
          >
            {items.map((item) => {
              const active = activeModule === item.module;
              return (
                <button
                  key={item.module}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  aria-label={item.label}
                  title={
                    desktopCollapsed
                      ? `${item.label} — ${item.description}`
                      : undefined
                  }
                  onClick={() => selectModule(item.module)}
                  className={`flex min-h-11 items-center rounded-xl text-left text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                    desktopCollapsed
                      ? "gap-3 px-3 lg:justify-center lg:px-0"
                      : "gap-3 px-3"
                  } ${active ? "bg-emerald-50 text-emerald-900" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`}
                >
                  <span
                    className={`relative grid size-8 shrink-0 place-items-center rounded-lg ${
                      active
                        ? "bg-white text-emerald-700 shadow-sm"
                        : "text-slate-400"
                    }`}
                    aria-hidden="true"
                  >
                    <ModuleIcon module={item.module} />
                    {active && desktopCollapsed && (
                      <span className="absolute -right-0.5 -top-0.5 hidden size-2 rounded-full bg-emerald-600 ring-2 ring-white lg:block" />
                    )}
                  </span>
                  <span
                    className={`truncate ${desktopCollapsed ? "lg:hidden" : ""}`}
                  >
                    {item.label}
                  </span>
                  {active && (
                    <span
                      className={`ml-auto size-1.5 rounded-full bg-emerald-600 ${desktopCollapsed ? "lg:hidden" : ""}`}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </aside>
  );
}
