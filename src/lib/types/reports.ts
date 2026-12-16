import type { HalfDayPeriod, LeaveRequestStatus, LeaveType } from "./leave";

export type ReportScope = "organization" | "employee";

export enum ProjectTimelineStatus {
  PLANNED = "planned",
  IN_PROGRESS = "in-progress",
  COMPLETED = "completed",
  DELAYED = "delayed",
  ON_HOLD = "on-hold",
}

export type ReportPeriod = {
  month: string;
  year: number;
  monthLabel: string;
  startDate: string;
  endDate: string;
};

export type ReportAttendanceSummary = {
  totalRecords: number;
  clockedInDays: number;
  presentDays: number;
  lateDays: number;
  halfDays: number;
  onLeaveDays: number;
  totalWorkedMinutes: number;
  totalBreakMinutes: number;
  totalOvertimeMinutes: number;
  averageWorkedMinutesPerDay: number;
  punctualityRate: number;
  pendingCorrections: number;
};

export type ReportDailyTrendItem = {
  date: string;
  present: number;
  late: number;
  halfDay: number;
  onLeave: number;
  workedHours: number;
};

export type ReportLeaveCategoryItem = {
  leaveType: LeaveType;
  label: string;
  annualQuota: number;
  approvedDays: number;
  pendingDays: number;
  requestsCount: number;
};

export type ReportLeaveSummary = {
  year: number;
  totalRequestsInMonth: number;
  approvedRequestsInMonth: number;
  pendingRequestsInMonth: number;
  rejectedRequestsInMonth: number;
  halfDayRequestsInMonth: number;
  totalApprovedDaysInYear: number;
  totalPendingDaysInYear: number;
  byCategory: ReportLeaveCategoryItem[];
};

export type ReportShiftDistributionItem = {
  shiftName: string;
  schedule: string;
  employeeCount: number;
};

export type ProjectSummary = {
  total: number;
  completed: number;
  inProgress: number;
  delayed: number;
  averageProgress: number;
  onTimeRate: number;
};

export type ReportEmployeeRow = {
  uid: string;
  employeeCode: string | null;
  name: string;
  email: string;
  designation: string | null;
  shiftName: string;
  presentDays: number;
  lateDays: number;
  halfDays: number;
  workedMinutes: number;
  overtimeMinutes: number;
  lateMinutes: number;
  punctualityRate: number;
  approvedLeaveDaysYear: number;
  pendingLeaveDaysYear: number;
  remainingBalances: {
    annual: number;
    sick: number;
    mourning: number;
    paternal: number;
    unpaid: number;
  };
  projectStats?: ProjectSummary;
};

export type ReportsOverview = {
  scope: ReportScope;
  period: ReportPeriod;
  headcount: number;
  attendanceSummary: ReportAttendanceSummary;
  dailyTrend: ReportDailyTrendItem[];
  leaveSummary: ReportLeaveSummary;
  shiftDistribution: ReportShiftDistributionItem[];
  employeeBreakdown: ReportEmployeeRow[];
};

export type MonthlyPunctualityPoint = {
  month: string;
  monthLabel: string;
  clockedInDays: number;
  presentDays: number;
  lateDays: number;
  halfDays: number;
  punctualityRate: number;
  workedHours: number;
  lateMinutes: number;
};

export type EmployeeDailyLogEntry = {
  date: string;
  status: string;
  clockIn: string | null;
  clockOut: string | null;
  lateMinutes: number;
  workedMinutes: number;
  overtimeMinutes: number;
  leaveType: LeaveType | null;
  isHalfDay: boolean;
};

export type ProjectTimelineItem = {
  _id: string;
  employeeId?: unknown;
  projectName: string;
  role: string;
  status: ProjectTimelineStatus;
  startDate: string;
  dueDate: string;
  completedAt: string | null;
  progressPercent: number;
  notes: string | null;
  isOverdue: boolean;
  deliveredOnTime: boolean;
};

export type CreateProjectTimelineInput = {
  employeeUid?: string;
  projectName: string;
  role?: string;
  status?: ProjectTimelineStatus;
  startDate: string;
  dueDate: string;
  progressPercent?: number;
  notes?: string;
};

export type EmployeeRecognitionPillar = {
  category: "punctuality" | "completion" | "handover";
  title: string;
  badgeTitle: string;
  tier: "gold" | "silver" | "growing";
  metricLabel: string;
  praiseText: string;
};

export type EmployeeRecognition = {
  headline: string;
  summaryMessage: string;
  badges: string[];
  pillars: EmployeeRecognitionPillar[];
};

export type IndividualEmployeeReport = {
  period: ReportPeriod;
  employee: {
    uid: string;
    employeeCode: string | null;
    name: string;
    email: string;
    designation: string | null;
    joiningDate: string | null;
    photoUrl: string | null;
    shiftName: string;
    shiftSchedule: string;
  };
  punctuality: {
    punctualityRate: number;
    teamAveragePunctualityRate: number;
    punctualityDeltaVsTeam: number;
    clockedInDays: number;
    presentDays: number;
    lateDays: number;
    halfDays: number;
    totalLateMinutes: number;
    averageLateMinutes: number;
    onTimeStreak: number;
    totalWorkedMinutes: number;
    totalBreakMinutes: number;
    totalOvertimeMinutes: number;
    averageWorkedMinutesPerDay: number;
    teamAverageWorkedMinutesPerDay: number;
    monthlyTrend: MonthlyPunctualityPoint[];
    dailyLog: EmployeeDailyLogEntry[];
  };
  leave: {
    year: number;
    balances: Array<{
      leaveType: LeaveType;
      label: string;
      allocatedDays: number;
      usedDays: number;
      pendingDays: number;
      availableDays: number;
    }>;
    recentRequests: Array<{
      _id: string;
      leaveType: LeaveType;
      startDate: string;
      endDate: string;
      totalDays: number;
      isHalfDay: boolean;
      halfDayPeriod: HalfDayPeriod | null;
      status: LeaveRequestStatus;
      reason: string;
    }>;
  };
  projectTimeline: {
    summary: ProjectSummary;
    items: ProjectTimelineItem[];
  };
  recognition?: EmployeeRecognition;
};

export type EmployeeComparisonReport = {
  period: { month: string; year: number; monthLabel: string };
  availableEmployees: Array<{
    uid: string;
    employeeCode: string | null;
    name: string;
    designation: string | null;
  }>;
  teamBenchmark: {
    headcount: number;
    avgPunctualityRate: number;
    avgWorkedHours: number;
    avgOvertimeHours: number;
    avgLateMinutes: number;
    avgApprovedLeaveDays: number;
    avgProjectProgress: number;
  };
  employees: Array<{
    uid: string;
    employeeCode: string | null;
    name: string;
    email: string;
    designation: string | null;
    shiftName: string;
    attendance: {
      presentDays: number;
      lateDays: number;
      halfDays: number;
      workedMinutes: number;
      overtimeMinutes: number;
      lateMinutes: number;
      punctualityRate: number;
      punctualityDeltaVsTeam: number;
      monthlyTrend: MonthlyPunctualityPoint[];
    };
    leave: {
      approvedDaysYear: number;
      pendingDaysYear: number;
      remainingBalances: {
        annual: number;
        sick: number;
        mourning: number;
        paternal: number;
        unpaid: number;
      };
    };
    projects: ProjectSummary;
  }>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function isReportsOverview(value: unknown): value is ReportsOverview {
  return (
    isRecord(value) &&
    (value["scope"] === "organization" || value["scope"] === "employee") &&
    isRecord(value["period"]) &&
    typeof value["headcount"] === "number" &&
    isRecord(value["attendanceSummary"]) &&
    Array.isArray(value["dailyTrend"]) &&
    isRecord(value["leaveSummary"]) &&
    Array.isArray(value["shiftDistribution"]) &&
    Array.isArray(value["employeeBreakdown"])
  );
}

export function isIndividualEmployeeReport(value: unknown): value is IndividualEmployeeReport {
  return (
    isRecord(value) &&
    isRecord(value["period"]) &&
    isRecord(value["employee"]) &&
    isRecord(value["punctuality"]) &&
    isRecord(value["leave"]) &&
    isRecord(value["projectTimeline"])
  );
}

export function isEmployeeComparisonReport(value: unknown): value is EmployeeComparisonReport {
  return (
    isRecord(value) &&
    isRecord(value["period"]) &&
    Array.isArray(value["availableEmployees"]) &&
    isRecord(value["teamBenchmark"]) &&
    Array.isArray(value["employees"])
  );
}

export function isProjectTimelineItem(value: unknown): value is ProjectTimelineItem {
  return (
    isRecord(value) &&
    typeof value["_id"] === "string" &&
    typeof value["projectName"] === "string" &&
    typeof value["startDate"] === "string" &&
    typeof value["dueDate"] === "string"
  );
}
