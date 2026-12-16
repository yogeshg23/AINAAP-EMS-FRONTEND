import { DashboardOverview } from "@/components/organisms/DashboardOverview";
import { PeopleTable } from "@/components/organisms/people/PeopleTable";
import { TimeAndAttendanceManagement } from "@/components/organisms/attendance/TimeAndAttendanceManagement";
import { ShiftManagement } from "@/components/organisms/shifts/ShiftManagement";
import { ReportsManagement } from "@/components/organisms/reports/ReportsManagement";
import { CompanySettingsManagement } from "@/components/organisms/company-settings/CompanySettingsManagement";
import { ProjectsManagement } from "@/components/organisms/projects/ProjectsManagement";
import type { Employee } from "@/lib/types/employee";
import { Permission, hasPermission } from "@/lib/permissions";
import { DashboardModule, type DashboardModulePlaceholderProps } from "./types";

const modulePermissions: Partial<Record<DashboardModule, Permission>> = {
  [DashboardModule.PEOPLE]: Permission.MANAGE_EMPLOYEES,
  [DashboardModule.ATTENDANCE]: Permission.ATTENDANCE_VIEW_OWN,
  [DashboardModule.LEAVE_BALANCE]: Permission.LEAVE_VIEW_OWN,
  [DashboardModule.SHIFTS]: Permission.MANAGE_SHIFTS,
  [DashboardModule.REPORTS]: Permission.REPORTS_VIEW_OWN,
  [DashboardModule.COMPANY_SETTINGS]: Permission.COMPANY_SETTINGS_VIEW,
  [DashboardModule.PROJECTS]: Permission.PROJECTS_VIEW,
};

export function DashboardModuleView({
  module,
  employee,
  attendanceInitialTab = "attendance",
  isModuleEnabled,
  onNavigate,
}: DashboardModulePlaceholderProps & {
  employee: Employee;
  attendanceInitialTab?: "attendance" | "leave";
  isModuleEnabled?: (module: DashboardModule) => boolean;
  onNavigate?: (module: DashboardModule, options?: { attendanceTab?: "attendance" | "leave" }) => void;
}) {
  const requiredPermission = modulePermissions[module];
  if (requiredPermission && !hasPermission(employee.roles, requiredPermission)) {
    return <div role="alert" className="p-8 text-sm text-slate-600">You do not have permission to access this module.</div>;
  }
  if (isModuleEnabled && !isModuleEnabled(module)) {
    return (
      <div role="status" className="p-8 text-sm text-slate-600">
        This module is currently disabled in Remote Config.
      </div>
    );
  }

  if (module === DashboardModule.OVERVIEW) {
    return <DashboardOverview employee={employee} {...(onNavigate ? { onNavigate } : {})} />;
  }

  if (module === DashboardModule.PEOPLE) {
    return (
      <div className="mx-auto w-full max-w-7xl px-5 py-9 sm:px-8 lg:px-10 lg:py-12">
        <PeopleTable
          canManageEmployees={hasPermission(employee.roles, Permission.MANAGE_EMPLOYEES)}
          canManageAdmins={hasPermission(employee.roles, Permission.MANAGE_ADMINS)}
          canManageRoles={hasPermission(employee.roles, Permission.MANAGE_ROLES)}
          currentUid={employee.uid}
        />
      </div>
    );
  }

  if (module === DashboardModule.ATTENDANCE) {
    return (
      <TimeAndAttendanceManagement
        key={`attendance-${attendanceInitialTab}`}
        employee={employee}
        initialTab={attendanceInitialTab}
      />
    );
  }

  if (module === DashboardModule.LEAVE_BALANCE) {
    return <TimeAndAttendanceManagement key="leave" employee={employee} initialTab="leave" />;
  }

  if (module === DashboardModule.SHIFTS) {
    return <ShiftManagement />;
  }

  if (module === DashboardModule.REPORTS) {
    return <ReportsManagement employee={employee} />;
  }

  if (module === DashboardModule.COMPANY_SETTINGS) {
    return <CompanySettingsManagement employee={employee} />;
  }

  if (module === DashboardModule.PROJECTS) {
    return <ProjectsManagement employee={employee} />;
  }

  return null;
}
