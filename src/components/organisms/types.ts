import type { Employee } from "@/lib/types/employee";
import type { DashboardModule } from "./dashboard-navigation/types";

export type DashboardOverviewProps = {
  employee: Employee;
  onNavigate?: (module: DashboardModule, options?: { attendanceTab?: "attendance" | "leave" }) => void;
};

export type DashboardMetric = {
  label: string;
  value: string;
  detail: string;
  icon: string;
  tone: string;
  module?: DashboardModule;
  attendanceTab?: "attendance" | "leave";
};
