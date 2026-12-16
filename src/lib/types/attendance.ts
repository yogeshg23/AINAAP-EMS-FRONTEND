export enum AttendanceCorrectionStatus {
  PENDING = "pending",
  APPROVED = "approved",
  REJECTED = "rejected",
}

export type AttendanceCorrection = {
  _id?: string;
  date: string | null;
  originalClockIn?: string | null;
  originalClockOut?: string | null;
  requestedClockIn: string | null;
  requestedClockOut: string | null;
  reason: string;
  status: string;
  reviewNote?: string | null;
  reviewedAt?: string | null;
  createdAt?: string | null;
  employeeUid?: string | null;
  employeeName?: string | null;
  employeeEmail?: string | null;
  employeeDesignation?: string | null;
};

export type AttendanceCorrectionInput = {
  date: string;
  requestedClockIn?: string;
  requestedClockOut?: string;
  reason: string;
};

export type AttendanceRecord = {
  date: string;
  clockIn: string | null;
  clockOut: string | null;
  breaks: Array<{ startTime: string; endTime?: string; durationMinutes: number }>;
  totalOfficeMinutes: number;
  totalBreakMinutes: number;
  netWorkingMinutes: number;
  lateMinutes: number;
  overtimeMinutes: number;
  status: string;
  monthlyLateCount: number;
  halfDayReason: string | null;
  schedule: {
    clockIn: string;
    clockOut: string;
    breakStart: string;
    breakDurationMinutes: number;
    graceMinutes: number;
    lateGraceEndsAt: string;
    halfDayAfterLateDays: number;
  };
  employeeName?: string | null;
  employeeEmail?: string | null;
  employeeDesignation?: string | null;
};

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

export function isAttendanceRecord(value: unknown): value is AttendanceRecord {
  if (!value || typeof value !== "object") return false;
  if (!("date" in value) || typeof value.date !== "string") return false;
  if (!("clockIn" in value) || !isNullableString(value.clockIn)) return false;
  if (!("clockOut" in value) || !isNullableString(value.clockOut)) return false;
  if (!("breaks" in value) || !Array.isArray(value.breaks)) return false;
  if (!("totalOfficeMinutes" in value) || typeof value.totalOfficeMinutes !== "number") return false;
  if (!("totalBreakMinutes" in value) || typeof value.totalBreakMinutes !== "number") return false;
  if (!("netWorkingMinutes" in value) || typeof value.netWorkingMinutes !== "number") return false;
  if (!("lateMinutes" in value) || typeof value.lateMinutes !== "number") return false;
  if (!("overtimeMinutes" in value) || typeof value.overtimeMinutes !== "number") return false;
  if (!("status" in value) || typeof value.status !== "string") return false;
  if (!("monthlyLateCount" in value) || typeof value.monthlyLateCount !== "number") return false;
  if (!("halfDayReason" in value) || !isNullableString(value.halfDayReason)) return false;

  if (!("schedule" in value) || !value.schedule || typeof value.schedule !== "object") return false;
  const schedule = value.schedule;
  if (!("clockIn" in schedule) || typeof schedule.clockIn !== "string") return false;
  if (!("clockOut" in schedule) || typeof schedule.clockOut !== "string") return false;
  if (!("breakStart" in schedule) || typeof schedule.breakStart !== "string") return false;
  if (!("breakDurationMinutes" in schedule) || typeof schedule.breakDurationMinutes !== "number") return false;
  if (!("graceMinutes" in schedule) || typeof schedule.graceMinutes !== "number") return false;
  if (!("lateGraceEndsAt" in schedule) || typeof schedule.lateGraceEndsAt !== "string") return false;
  if (!("halfDayAfterLateDays" in schedule) || typeof schedule.halfDayAfterLateDays !== "number") return false;

  return true;
}

export function isAttendanceCorrection(value: unknown): value is AttendanceCorrection {
  if (!value || typeof value !== "object") return false;
  if (!("date" in value) || !isNullableString(value.date)) return false;
  if (!("requestedClockIn" in value) || !isNullableString(value.requestedClockIn)) return false;
  if (!("requestedClockOut" in value) || !isNullableString(value.requestedClockOut)) return false;
  if (!("reason" in value) || typeof value.reason !== "string") return false;
  if (!("status" in value) || typeof value.status !== "string") return false;
  return true;
}
