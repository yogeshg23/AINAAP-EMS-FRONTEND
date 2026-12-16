import { UserRole } from "./types/auth";

export enum Permission {
  MANAGE_ADMINS = "manageAdmins",
  MANAGE_EMPLOYEES = "manageEmployees",
  MANAGE_SHIFTS = "manageShifts",
  ATTENDANCE_VIEW_ALL = "attendance.viewAll",
  ATTENDANCE_VIEW_OWN = "attendance.viewOwn",
  ATTENDANCE_EDIT = "attendance.edit",
  ATTENDANCE_CLOCK = "attendance.clock",
  LEAVE_MANAGE = "leave.manage",
  LEAVE_VIEW_OWN = "leave.viewOwn",
  LEAVE_APPLY = "leave.apply",
  COMPANY_SETTINGS_VIEW = "companySettings.view",
  COMPANY_SETTINGS_MANAGE = "companySettings.manage",
  REPORTS_VIEW_ALL = "reports.viewAll",
  REPORTS_VIEW_OWN = "reports.viewOwn",
  PROJECTS_MANAGE = "projects.manage",
  PROJECTS_VIEW = "projects.view",
  MANAGE_ROLES = "manageRoles",
}

const rolePermissions: Record<UserRole, readonly Permission[]> = {
  [UserRole.SUPERADMIN]: [
    Permission.MANAGE_ADMINS,
    Permission.MANAGE_EMPLOYEES,
    Permission.MANAGE_SHIFTS,
    Permission.ATTENDANCE_VIEW_ALL,
    Permission.ATTENDANCE_VIEW_OWN,
    Permission.ATTENDANCE_EDIT,
    Permission.ATTENDANCE_CLOCK,
    Permission.LEAVE_MANAGE,
    Permission.LEAVE_VIEW_OWN,
    Permission.LEAVE_APPLY,
    Permission.COMPANY_SETTINGS_VIEW,
    Permission.COMPANY_SETTINGS_MANAGE,
    Permission.REPORTS_VIEW_ALL,
    Permission.REPORTS_VIEW_OWN,
    Permission.PROJECTS_MANAGE,
    Permission.PROJECTS_VIEW,
    Permission.MANAGE_ROLES,
  ],
  [UserRole.ADMIN]: [
    Permission.MANAGE_EMPLOYEES,
    Permission.MANAGE_SHIFTS,
    Permission.ATTENDANCE_VIEW_ALL,
    Permission.ATTENDANCE_VIEW_OWN,
    Permission.ATTENDANCE_EDIT,
    Permission.ATTENDANCE_CLOCK,
    Permission.LEAVE_MANAGE,
    Permission.LEAVE_VIEW_OWN,
    Permission.LEAVE_APPLY,
    Permission.COMPANY_SETTINGS_VIEW,
    Permission.REPORTS_VIEW_ALL,
    Permission.REPORTS_VIEW_OWN,
    Permission.PROJECTS_MANAGE,
    Permission.PROJECTS_VIEW,
  ],
  [UserRole.EMPLOYEE]: [
    Permission.ATTENDANCE_VIEW_OWN,
    Permission.ATTENDANCE_CLOCK,
    Permission.LEAVE_VIEW_OWN,
    Permission.LEAVE_APPLY,
    Permission.REPORTS_VIEW_OWN,
    Permission.PROJECTS_VIEW,
  ],
};

export function hasPermission(roles: readonly UserRole[], permission: Permission): boolean {
  return roles.some((role) => rolePermissions[role].includes(permission));
}

export function getRoleLabel(roles: readonly UserRole[]): string {
  if (hasPermission(roles, Permission.MANAGE_ROLES) || hasPermission(roles, Permission.MANAGE_EMPLOYEES)) {
    return "Admin";
  }
  return "Employee";
}
