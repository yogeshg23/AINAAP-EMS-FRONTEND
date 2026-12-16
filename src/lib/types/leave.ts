export enum LeaveType {
  ANNUAL = "annual",
  SICK = "sick",
  MOURNING = "mourning",
  PATERNAL = "paternal",
  UNPAID = "unpaid",
}

export const DEFAULT_LEAVE_QUOTAS: Record<
  LeaveType,
  { label: string; days: number; description: string }
> = {
  [LeaveType.ANNUAL]: {
    label: "Annual Leave",
    days: 18,
    description: "Paid annual vacation and personal time off.",
  },
  [LeaveType.SICK]: {
    label: "Sick Leave",
    days: 12,
    description: "Medical recovery, illness, and health appointments.",
  },
  [LeaveType.MOURNING]: {
    label: "Mourning Leave",
    days: 13,
    description: "Bereavement and mourning period for family loss.",
  },
  [LeaveType.PATERNAL]: {
    label: "Paternal Leave",
    days: 15,
    description: "Paternity leave to support family and newborn care.",
  },
  [LeaveType.UNPAID]: {
    label: "Unpaid Leave",
    days: 30,
    description: "Unpaid leave to balance time off when paid leave is exhausted (up to 30 days).",
  },
};

export enum LeaveRequestStatus {
  PENDING = "pending",
  APPROVED = "approved",
  REJECTED = "rejected",
  CANCELLED = "cancelled",
}

export enum HalfDayPeriod {
  FIRST_HALF = "first-half",
  SECOND_HALF = "second-half",
}

export type LeaveRequestInput = {
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
  isHalfDay?: boolean;
  halfDayPeriod?: HalfDayPeriod | null;
};

export type LeaveEmployeeSummary = {
  uid?: string;
  employeeCode?: string | null;
  name: string;
  email?: string;
  designation?: string | null;
};

export type SandwichPolicy = {
  enabled: boolean;
  weeklyOffDay: string;
  workingDays: string[];
};

export type LeaveRequest = LeaveRequestInput & {
  _id: string;
  status: LeaveRequestStatus;
  totalDays?: number;
  sandwichDays?: number;
  sandwichDates?: string[];
  employeeId: string | LeaveEmployeeSummary;
  reviewedBy?: LeaveEmployeeSummary | string | null;
  reviewNote?: string | null;
  reviewedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type LeavePolicy = {
  _id?: string;
  leaveType: LeaveType;
  label: string;
  annualQuota: number;
  description: string;
  isActive: boolean;
};

export type UpdateLeavePolicyInput = {
  annualQuota?: number;
  label?: string;
  description?: string;
  isActive?: boolean;
};

export type LeaveBalanceItem = {
  leaveType: LeaveType;
  label: string;
  description: string;
  isActive: boolean;
  baseQuotaDays: number;
  adjustmentDays: number;
  allocatedDays: number;
  usedDays: number;
  pendingDays: number;
  remainingDays: number;
  availableDays: number;
  adjustmentNote: string | null;
};

export type LeaveBalanceSummary = {
  totalAllocatedDays: number;
  totalUsedDays: number;
  totalPendingDays: number;
  totalRemainingDays: number;
  totalAvailableDays: number;
};

export type EmployeeLeaveBalanceReport = {
  year: number;
  resetsOn?: string;
  resetPolicy?: string;
  sandwichPolicy?: SandwichPolicy;
  employee: LeaveEmployeeSummary;
  summary: LeaveBalanceSummary;
  balances: LeaveBalanceItem[];
};

export type TeamLeaveBalancesReport = {
  year: number;
  resetsOn?: string;
  resetPolicy?: string;
  sandwichPolicy?: SandwichPolicy;
  policies: LeavePolicy[];
  employees: EmployeeLeaveBalanceReport[];
};

export function isSandwichPolicy(value: unknown): value is SandwichPolicy {
  return (
    isRecord(value) &&
    typeof value["enabled"] === "boolean" &&
    typeof value["weeklyOffDay"] === "string" &&
    Array.isArray(value["workingDays"])
  );
}

export function isHalfDayPeriod(value: unknown): value is HalfDayPeriod {
  return Object.values(HalfDayPeriod).some((period) => period === value);
}

export type AdjustLeaveBalanceInput = {
  year?: number;
  leaveType: LeaveType;
  adjustmentDays: number;
  note?: string;
};

export function isLeaveType(value: unknown): value is LeaveType {
  return Object.values(LeaveType).some((type) => type === value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isLeaveEmployeeSummary(value: unknown): value is LeaveEmployeeSummary {
  return (
    isRecord(value) &&
    typeof value["name"] === "string" &&
    (!("uid" in value) || typeof value["uid"] === "string") &&
    (!("email" in value) || typeof value["email"] === "string")
  );
}

export function isLeaveRequest(value: unknown): value is LeaveRequest {
  if (!isRecord(value)) return false;
  return (
    typeof value["_id"] === "string" &&
    isLeaveType(value["leaveType"]) &&
    typeof value["startDate"] === "string" &&
    typeof value["endDate"] === "string" &&
    typeof value["reason"] === "string" &&
    Object.values(LeaveRequestStatus).some((status) => status === value["status"]) &&
    (typeof value["employeeId"] === "string" || isLeaveEmployeeSummary(value["employeeId"])) &&
    (!("totalDays" in value) || typeof value["totalDays"] === "number") &&
    (!("isHalfDay" in value) || typeof value["isHalfDay"] === "boolean") &&
    (!("halfDayPeriod" in value) || value["halfDayPeriod"] === null || isHalfDayPeriod(value["halfDayPeriod"])) &&
    (!("reviewNote" in value) || value["reviewNote"] === null || typeof value["reviewNote"] === "string") &&
    (!("reviewedAt" in value) || value["reviewedAt"] === null || typeof value["reviewedAt"] === "string") &&
    (!("createdAt" in value) || typeof value["createdAt"] === "string")
  );
}

export function isLeavePolicy(value: unknown): value is LeavePolicy {
  return (
    isRecord(value) &&
    isLeaveType(value["leaveType"]) &&
    typeof value["label"] === "string" &&
    typeof value["annualQuota"] === "number" &&
    typeof value["description"] === "string" &&
    typeof value["isActive"] === "boolean"
  );
}

export function isLeaveBalanceItem(value: unknown): value is LeaveBalanceItem {
  return (
    isRecord(value) &&
    isLeaveType(value["leaveType"]) &&
    typeof value["label"] === "string" &&
    typeof value["allocatedDays"] === "number" &&
    typeof value["usedDays"] === "number" &&
    typeof value["pendingDays"] === "number" &&
    typeof value["remainingDays"] === "number" &&
    typeof value["availableDays"] === "number"
  );
}

export function isEmployeeLeaveBalanceReport(value: unknown): value is EmployeeLeaveBalanceReport {
  return (
    isRecord(value) &&
    typeof value["year"] === "number" &&
    isLeaveEmployeeSummary(value["employee"]) &&
    isRecord(value["summary"]) &&
    Array.isArray(value["balances"]) &&
    value["balances"].every(isLeaveBalanceItem)
  );
}

export function isTeamLeaveBalancesReport(value: unknown): value is TeamLeaveBalancesReport {
  return (
    isRecord(value) &&
    typeof value["year"] === "number" &&
    Array.isArray(value["policies"]) &&
    value["policies"].every(isLeavePolicy) &&
    Array.isArray(value["employees"]) &&
    value["employees"].every(isEmployeeLeaveBalanceReport)
  );
}
