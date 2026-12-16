import type { Weekday } from "./shift";

export type CompanyBrand = {
  companyName: string;
  tagline: string;
  logoUrl: string | null;
};

export type CompanySettings = {
  key: string;
  companyName: string;
  tagline: string;
  logoUrl?: string | null;
  contactEmail: string | null;
  website: string | null;
  address: string | null;
  workingDays: Weekday[];
  weeklyOffDay: Weekday;
  timezone: string;
  defaultClockInTime: string;
  defaultClockOutTime: string;
  breakStartTime: string;
  breakDurationMinutes: number;
  gracePeriodMinutes: number;
  halfDayAfterLateDays: number;
  leaveYearResetMonth: number;
  leaveYearResetDay: number;
  allowHalfDayLeave: boolean;
  requireLeaveReason: boolean;
  sandwichLeaveEnabled: boolean;
  updatedAt?: string | null;
};

export type UpdateCompanySettingsInput = Partial<Omit<CompanySettings, "key" | "updatedAt">>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function isCompanyBrand(value: unknown): value is CompanyBrand {
  return (
    isRecord(value) &&
    typeof value["companyName"] === "string" &&
    typeof value["tagline"] === "string" &&
    (value["logoUrl"] === null || value["logoUrl"] === undefined || typeof value["logoUrl"] === "string")
  );
}

export function isCompanySettings(value: unknown): value is CompanySettings {
  return (
    isRecord(value) &&
    typeof value["companyName"] === "string" &&
    typeof value["tagline"] === "string" &&
    Array.isArray(value["workingDays"]) &&
    typeof value["weeklyOffDay"] === "string" &&
    typeof value["timezone"] === "string" &&
    typeof value["defaultClockInTime"] === "string" &&
    typeof value["defaultClockOutTime"] === "string"
  );
}
