import type { UserRole } from "@/lib/types/auth";
import type { Permission } from "@/lib/permissions";

export enum DashboardModule {
  OVERVIEW = "overview",
  PEOPLE = "people",
  ATTENDANCE = "attendance",
  LEAVE_BALANCE = "leave-balance",
  SHIFTS = "shifts",
  REPORTS = "reports",
  COMPANY_SETTINGS = "company-settings",
  PROJECTS = "projects",
}

export type DashboardNavigationItem = {
  module: DashboardModule;
  label: string;
  icon: string;
  description: string;
  requiredPermission?: Permission;
};

export type DashboardSidebarProps = {
  activeModule: DashboardModule;
  roles: UserRole[];
  isModuleEnabled?: (module: DashboardModule) => boolean;
  onSelect: (module: DashboardModule) => void;
};

export type DashboardModulePlaceholderProps = {
  module: DashboardModule;
};
