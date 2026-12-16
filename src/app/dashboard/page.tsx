"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/atoms/Avatar";
import { Brand } from "@/components/atoms/Brand";
import { Button } from "@/components/atoms/Button";
import { Permission, hasPermission } from "@/lib/permissions";
import type { UserRole } from "@/lib/types/auth";
import { RemoteConfigKey } from "@/lib/types/remote-config";
import { ApiError, hrmsApi } from "@/lib/hrms-api";
import { useRemoteConfig } from "@/lib/use-remote-config";
import { ProfileEditor } from "@/components/organisms/profile-editor/ProfileEditor";
import type { ProfileEditorTab } from "@/components/organisms/profile-editor/types";
import { DashboardSidebar } from "@/components/organisms/dashboard-navigation/DashboardSidebar";
import { DashboardModuleView } from "@/components/organisms/dashboard-navigation/DashboardModuleView";
import { EmployeeContextSwitcher } from "@/components/organisms/dashboard-navigation/EmployeeContextSwitcher";
import { ProfileMenu } from "@/components/organisms/profile-editor/ProfileMenu";
import { DashboardModule } from "@/components/organisms/dashboard-navigation/types";

const MODULE_PERMISSION_MAP: Partial<Record<DashboardModule, Permission>> = {
  [DashboardModule.PEOPLE]: Permission.MANAGE_EMPLOYEES,
  [DashboardModule.ATTENDANCE]: Permission.ATTENDANCE_VIEW_OWN,
  [DashboardModule.LEAVE_BALANCE]: Permission.LEAVE_VIEW_OWN,
  [DashboardModule.SHIFTS]: Permission.MANAGE_SHIFTS,
  [DashboardModule.REPORTS]: Permission.REPORTS_VIEW_OWN,
  [DashboardModule.COMPANY_SETTINGS]: Permission.COMPANY_SETTINGS_VIEW,
  [DashboardModule.PROJECTS]: Permission.PROJECTS_VIEW,
};

function canAccessModule(
  roles: UserRole[],
  module: DashboardModule,
  isModuleEnabled: (mod: DashboardModule) => boolean,
): boolean {
  if (!isModuleEnabled(module)) return false;
  const required = MODULE_PERMISSION_MAP[module];
  return !required || hasPermission(roles, required);
}

export default function DashboardPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isProfileEditorOpen, setIsProfileEditorOpen] = useState(false);
  const [profileEditorTab, setProfileEditorTab] = useState<ProfileEditorTab>("profile");
  const [activeModule, setActiveModule] = useState(DashboardModule.OVERVIEW);
  const [attendanceInitialTab, setAttendanceInitialTab] = useState<"attendance" | "leave">("attendance");
  const session = useQuery({
    queryKey: ["session", "me"],
    queryFn: hrmsApi.me,
    retry: (_count, error) => !(error instanceof ApiError && error.status === 401),
  });
  const logout = useMutation({
    mutationFn: hrmsApi.logout,
    onSettled: async () => {
      await queryClient.clear();
      router.replace("/");
    },
  });
  const restoreSuperadmin = useMutation({
    mutationFn: hrmsApi.restoreSuperadminSession,
    onSuccess: async () => {
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "session" });
      await queryClient.invalidateQueries({ queryKey: ["session", "me"] });
      await queryClient.refetchQueries({ queryKey: ["session", "me"] });
      setIsProfileEditorOpen(false);
      router.replace("/dashboard");
    },
    onError: () => router.replace("/"),
  });

  const canViewSettings = Boolean(
    session.data && hasPermission(session.data.roles, Permission.COMPANY_SETTINGS_VIEW),
  );
  const workspaceSettings = useQuery({
    queryKey: ["company-settings"],
    queryFn: hrmsApi.companySettings,
    enabled: canViewSettings,
  });
  const workspaceBrand = useQuery({
    queryKey: ["company-brand"],
    queryFn: hrmsApi.companyBrand,
    enabled: Boolean(session.data),
  });
  const remoteConfig = useRemoteConfig(Boolean(session.data));

  useEffect(() => {
    if (session.isError && session.error instanceof ApiError && session.error.status === 401) {
      router.replace("/");
    }
  }, [router, session.error, session.isError]);

  if (session.isLoading || !session.data) {
    return <main className="grid min-h-screen place-items-center bg-[#f5f8f6]"><div className="flex items-center gap-3 text-sm text-slate-500"><span className="size-5 animate-spin rounded-full border-2 border-emerald-700/20 border-t-emerald-700" />Loading your workspace…</div></main>;
  }

  const maintenanceBannerEnabled = remoteConfig.getBoolean(RemoteConfigKey.MAINTENANCE_BANNER_ENABLED, false);
  const maintenanceBannerMessage = remoteConfig.getString(RemoteConfigKey.MAINTENANCE_BANNER_MESSAGE, "").trim();
  const canManageRoles = hasPermission(session.data.roles, Permission.MANAGE_ROLES);
  const resolvedModule = canAccessModule(session.data.roles, activeModule, remoteConfig.isModuleEnabled)
    ? activeModule
    : DashboardModule.OVERVIEW;

  function handleNavigate(
    targetModule: DashboardModule,
    options?: { attendanceTab?: "attendance" | "leave" },
  ) {
    setAttendanceInitialTab(options?.attendanceTab ?? "attendance");
    setActiveModule(targetModule);
  }

  return (
    <main className="min-h-screen bg-[#f5f8f6]">
      <header className="sticky top-0 z-10 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
          <div className="flex min-w-0 items-center gap-7">
            <Brand
              logoUrl={workspaceBrand.data?.logoUrl ?? workspaceSettings.data?.logoUrl ?? null}
            />
            <div className="hidden h-8 w-px bg-slate-200 sm:block" />
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-sm font-semibold text-slate-800">
                {workspaceBrand.data?.companyName ?? workspaceSettings.data?.companyName ?? "Ainaap Studio"}
              </p>
              <p className="text-xs text-slate-400">
                {workspaceBrand.data?.tagline ?? workspaceSettings.data?.tagline ?? "People workspace"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {canManageRoles && (
              <EmployeeContextSwitcher
                onSwitched={(target) => {
                  setIsProfileEditorOpen(false);
                  if (!canAccessModule(target.roles, activeModule, remoteConfig.isModuleEnabled)) {
                    setActiveModule(DashboardModule.OVERVIEW);
                  }
                }}
              />
            )}
            <ProfileMenu
              employee={session.data}
              isSigningOut={logout.isPending}
              onEdit={(tab = "profile") => {
                setProfileEditorTab(tab);
                setIsProfileEditorOpen(true);
              }}
              onNavigate={handleNavigate}
              onLogout={() => logout.mutate()}
            />
          </div>
        </div>
      </header>
      {maintenanceBannerEnabled && maintenanceBannerMessage && (
        <div role="status" className="border-b border-emerald-200/80 bg-emerald-50 px-5 py-2.5 text-xs font-medium text-emerald-950 sm:px-8 lg:px-10">
          <div className="mx-auto flex max-w-[1600px] items-center gap-2">
            <span className="inline-block size-2 shrink-0 rounded-full bg-emerald-600" aria-hidden="true" />
            <span>{maintenanceBannerMessage}</span>
          </div>
        </div>
      )}
      {session.data.impersonatedBy && (
        <div className="border-b border-amber-200/80 bg-gradient-to-r from-amber-50 via-amber-100/80 to-amber-50 px-5 py-3 text-sm text-amber-950 sm:px-8 lg:px-10">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name={session.data.name} photoUrl={session.data.photoUrl} className="size-9 shrink-0 ring-2 ring-amber-200" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-amber-950">
                    <span className="size-1.5 rounded-full bg-amber-600" aria-hidden="true" />
                    View as employee
                  </span>
                  <p className="truncate font-semibold text-amber-950">{session.data.name}</p>
                  {session.data.employeeCode && (
                    <span className="rounded-md bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                      {session.data.employeeCode}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-xs text-amber-900/80">
                  {session.data.designation ? `${session.data.designation} · ` : ""}
                  Read-only preview · Actions and edits are safely locked
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="hidden items-center gap-1 rounded-xl bg-white/70 p-1 ring-1 ring-amber-200/70 md:flex">
                <button
                  type="button"
                  onClick={() => handleNavigate(DashboardModule.OVERVIEW)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    resolvedModule === DashboardModule.OVERVIEW
                      ? "bg-amber-950 text-white shadow-xs"
                      : "text-amber-900 hover:bg-amber-100"
                  }`}
                >
                  Overview
                </button>
                {remoteConfig.isModuleEnabled(DashboardModule.ATTENDANCE) &&
                  hasPermission(session.data.roles, Permission.ATTENDANCE_VIEW_OWN) && (
                  <button
                    type="button"
                    onClick={() => handleNavigate(DashboardModule.ATTENDANCE, { attendanceTab: "attendance" })}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      resolvedModule === DashboardModule.ATTENDANCE
                        ? "bg-amber-950 text-white shadow-xs"
                        : "text-amber-900 hover:bg-amber-100"
                    }`}
                  >
                    Attendance &amp; leave
                  </button>
                )}
                {remoteConfig.isModuleEnabled(DashboardModule.REPORTS) &&
                  hasPermission(session.data.roles, Permission.REPORTS_VIEW_OWN) && (
                  <button
                    type="button"
                    onClick={() => handleNavigate(DashboardModule.REPORTS)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      resolvedModule === DashboardModule.REPORTS
                        ? "bg-amber-950 text-white shadow-xs"
                        : "text-amber-900 hover:bg-amber-100"
                    }`}
                  >
                    Reports
                  </button>
                )}
                {remoteConfig.isModuleEnabled(DashboardModule.PROJECTS) &&
                  hasPermission(session.data.roles, Permission.PROJECTS_VIEW) && (
                  <button
                    type="button"
                    onClick={() => handleNavigate(DashboardModule.PROJECTS)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      resolvedModule === DashboardModule.PROJECTS
                        ? "bg-amber-950 text-white shadow-xs"
                        : "text-amber-900 hover:bg-amber-100"
                    }`}
                  >
                    Projects
                  </button>
                )}
              </div>

              <Button
                className="min-h-9 px-3.5 text-xs sm:text-sm"
                disabled={restoreSuperadmin.isPending}
                onClick={() => restoreSuperadmin.mutate()}
              >
                {restoreSuperadmin.isPending ? "Returning…" : "Exit employee view"}
              </Button>
            </div>
          </div>
        </div>
      )}
      <div className="mx-auto flex min-h-[calc(100vh-76px)] max-w-[1600px] flex-col lg:flex-row">
        <DashboardSidebar
          activeModule={resolvedModule}
          roles={session.data.roles}
          isModuleEnabled={remoteConfig.isModuleEnabled}
          onSelect={(mod) => handleNavigate(mod)}
        />
        <div className="min-w-0 flex-1">
          <DashboardModuleView
            module={resolvedModule}
            employee={session.data}
            attendanceInitialTab={attendanceInitialTab}
            isModuleEnabled={remoteConfig.isModuleEnabled}
            onNavigate={handleNavigate}
          />
        </div>
      </div>
      {isProfileEditorOpen && (
        <ProfileEditor
          employee={session.data}
          initialTab={profileEditorTab}
          onClose={() => setIsProfileEditorOpen(false)}
          onSaved={(employee) => {
            queryClient.setQueryData(["session", "me"], employee);
            setIsProfileEditorOpen(false);
          }}
        />
      )}
    </main>
  );
}
