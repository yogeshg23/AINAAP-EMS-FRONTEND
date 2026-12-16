import { UserRole } from "./auth";

export enum RemoteConfigKey {
  MAINTENANCE_BANNER_ENABLED = "maintenance_banner_enabled",
  MAINTENANCE_BANNER_MESSAGE = "maintenance_banner_message",
  FORGOT_PASSWORD_ENABLED = "forgot_password_enabled",
  PEOPLE_MODULE_ENABLED = "people_module_enabled",
  ATTENDANCE_MODULE_ENABLED = "attendance_module_enabled",
  SHIFTS_MODULE_ENABLED = "shifts_module_enabled",
  REPORTS_MODULE_ENABLED = "reports_module_enabled",
  PROJECTS_MODULE_ENABLED = "projects_module_enabled",
  REPORTS_RECOGNITION_ENABLED = "reports_recognition_enabled",
  EMPLOYEE_SELF_PROGRESS_UPDATE = "employee_self_progress_update",
  MAX_UPLOAD_SIZE_MB = "max_upload_size_mb",
}

export enum RemoteConfigGroup {
  MODULES = "modules",
  FEATURES = "features",
  UI = "ui",
  AUTH = "auth",
  REPORTS = "reports",
  PROJECTS = "projects",
  LIMITS = "limits",
  ANNOUNCEMENTS = "announcements",
  GENERAL = "general",
}

export enum RemoteConfigValueType {
  BOOLEAN = "boolean",
  STRING = "string",
  NUMBER = "number",
  JSON = "json",
}

export interface RemoteConfigCondition {
  role: UserRole;
  value: unknown;
}

export interface RemoteConfigParameter {
  id: string;
  key: string;
  valueType: RemoteConfigValueType;
  defaultValue: unknown;
  conditions: RemoteConfigCondition[];
  description: string;
  group: string;
  isActive: boolean;
  updatedAt: string | null;
}

export interface RemoteConfigVersionSummary {
  version: number;
  changeSummary: string;
  publishedByName: string;
  publishedAt: string;
  parameterCount: number;
}

export interface RemoteConfigDashboard {
  currentVersion: number;
  lastPublishedAt: string | null;
  hasUnpublishedChanges: boolean;
  parameters: RemoteConfigParameter[];
  versions: RemoteConfigVersionSummary[];
}

export interface RemoteConfigClientPayload {
  version: number;
  fetchedAt: string;
  values: Record<string, unknown>;
}

export interface UpsertRemoteConfigParameterInput {
  key: string;
  valueType: RemoteConfigValueType;
  defaultValue: unknown;
  conditions?: RemoteConfigCondition[];
  description?: string;
  group?: string;
  isActive?: boolean;
  publishNow?: boolean;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValueType(value: unknown): value is RemoteConfigValueType {
  return Object.values(RemoteConfigValueType).includes(value as RemoteConfigValueType);
}

function isCondition(value: unknown): value is RemoteConfigCondition {
  if (!isObject(value)) return false;
  return (
    typeof value["role"] === "string" &&
    Object.values(UserRole).includes(value["role"] as UserRole) &&
    "value" in value
  );
}

function isParameter(value: unknown): value is RemoteConfigParameter {
  if (!isObject(value)) return false;
  return (
    typeof value["id"] === "string" &&
    typeof value["key"] === "string" &&
    isValueType(value["valueType"]) &&
    "defaultValue" in value &&
    Array.isArray(value["conditions"]) &&
    value["conditions"].every(isCondition) &&
    typeof value["description"] === "string" &&
    typeof value["group"] === "string" &&
    typeof value["isActive"] === "boolean"
  );
}

function isVersionSummary(value: unknown): value is RemoteConfigVersionSummary {
  if (!isObject(value)) return false;
  return (
    typeof value["version"] === "number" &&
    typeof value["changeSummary"] === "string" &&
    typeof value["publishedByName"] === "string" &&
    typeof value["publishedAt"] === "string" &&
    typeof value["parameterCount"] === "number"
  );
}

export function isRemoteConfigClientPayload(value: unknown): value is RemoteConfigClientPayload {
  if (!isObject(value)) return false;
  return (
    typeof value["version"] === "number" &&
    typeof value["fetchedAt"] === "string" &&
    isObject(value["values"])
  );
}

export function isRemoteConfigDashboard(value: unknown): value is RemoteConfigDashboard {
  if (!isObject(value)) return false;
  return (
    typeof value["currentVersion"] === "number" &&
    (value["lastPublishedAt"] === null || typeof value["lastPublishedAt"] === "string") &&
    typeof value["hasUnpublishedChanges"] === "boolean" &&
    Array.isArray(value["parameters"]) &&
    value["parameters"].every(isParameter) &&
    Array.isArray(value["versions"]) &&
    value["versions"].every(isVersionSummary)
  );
}
