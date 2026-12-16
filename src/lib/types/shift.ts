export enum Weekday {
  MONDAY = "monday",
  TUESDAY = "tuesday",
  WEDNESDAY = "wednesday",
  THURSDAY = "thursday",
  FRIDAY = "friday",
  SATURDAY = "saturday",
  SUNDAY = "sunday",
}

export type ShiftConfiguration = {
  id: string;
  name: string;
  clockIn: string;
  clockOut: string;
  breakStart: string;
  breakDurationMinutes: number;
  graceMinutes: number;
  halfDayAfterLateDays: number;
  workingDays: Weekday[];
  isDefault: boolean;
  isActive: boolean;
};

type ShiftConfigurationPayload = Omit<ShiftConfiguration, "id"> &
  ({ id: string; _id?: string } | { id?: string; _id: string });

export type ShiftConfigurationInput = Omit<ShiftConfiguration, "id">;

function isWeekday(value: unknown): value is Weekday {
  return Object.values(Weekday).some((weekday) => weekday === value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function isShiftConfiguration(value: unknown): value is ShiftConfigurationPayload {
  if (!isRecord(value)) return false;
  const record = value;
  const id = record["id"] ?? record["_id"];
  return typeof id === "string" && id.length > 0 &&
    typeof record["name"] === "string" &&
    typeof record["clockIn"] === "string" &&
    typeof record["clockOut"] === "string" &&
    typeof record["breakStart"] === "string" &&
    typeof record["breakDurationMinutes"] === "number" && Number.isFinite(record["breakDurationMinutes"]) &&
    typeof record["graceMinutes"] === "number" && Number.isFinite(record["graceMinutes"]) &&
    typeof record["halfDayAfterLateDays"] === "number" && Number.isFinite(record["halfDayAfterLateDays"]) &&
    Array.isArray(record["workingDays"]) && record["workingDays"].every(isWeekday) &&
    typeof record["isDefault"] === "boolean" &&
    typeof record["isActive"] === "boolean";
}

export function parseShiftConfiguration(value: unknown): ShiftConfiguration | null {
  if (!isShiftConfiguration(value)) return null;
  const id = value.id ?? value._id;
  if (!id) return null;
  return {
    id,
    name: value.name,
    clockIn: value.clockIn,
    clockOut: value.clockOut,
    breakStart: value.breakStart,
    breakDurationMinutes: value.breakDurationMinutes,
    graceMinutes: value.graceMinutes,
    halfDayAfterLateDays: value.halfDayAfterLateDays,
    workingDays: value.workingDays,
    isDefault: value.isDefault,
    isActive: value.isActive,
  };
}

export function parseShiftConfigurations(value: unknown): ShiftConfiguration[] | null {
  let candidates: unknown = value;
  if (isRecord(value)) {
    if (Array.isArray(value["shifts"])) candidates = value["shifts"];
    else if (Array.isArray(value["data"])) candidates = value["data"];
    else if (Array.isArray(value["items"])) candidates = value["items"];
  }
  if (!Array.isArray(candidates)) return null;
  const parsed = candidates.map(parseShiftConfiguration);
  return parsed.every((shift) => shift !== null)
    ? parsed.filter((shift) => shift !== null)
    : null;
}
