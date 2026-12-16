import { isUserRole, type UserRole } from "./auth";

export enum EmployeeStatus {
  ACTIVE = "active",
  INACTIVE = "inactive",
}

export function isEmployeeStatus(value: unknown): value is EmployeeStatus {
  return Object.values(EmployeeStatus).some((status) => status === value);
}

export type Employee = {
  uid: string;
  employeeCode?: string;
  name: string;
  email: string;
  phone?: string;
  photoUrl?: string | null;
  shiftId?: string | null;
  shiftName?: string | null;
  shiftSchedule?: string | null;
  designation?: string;
  departmentId?: string | null;
  roles: UserRole[];
  status?: EmployeeStatus;
  joiningDate?: string;
  impersonatedBy?: string;
};

export type OnboardEmployeeInput = {
  employeeCode: string;
  name: string;
  email: string;
  password: string;
  designation?: string;
  phone?: string;
  joiningDate?: string;
};

export type UpdateOwnProfileInput = {
  name?: string;
  phone?: string;
};

export type UpdateEmployeeDesignationInput = {
  designation: string;
};

export type UpdateEmployeeAdminInput = {
  name?: string;
  phone?: string;
  designation?: string;
  joiningDate?: string;
  status?: EmployeeStatus;
};

export function isEmployee(value: unknown): value is Employee {
  if (!value || typeof value !== "object") return false;

  return (
    "uid" in value && typeof value.uid === "string" &&
    "name" in value && typeof value.name === "string" &&
    "email" in value && typeof value.email === "string" &&
    "roles" in value && Array.isArray(value.roles) && value.roles.every(isUserRole) &&
    (!("employeeCode" in value) || typeof value.employeeCode === "string") &&
    (!("phone" in value) || typeof value.phone === "string") &&
    (!("photoUrl" in value) || value.photoUrl === null || typeof value.photoUrl === "string") &&
    (!("shiftId" in value) || value.shiftId === null || typeof value.shiftId === "string") &&
    (!("shiftName" in value) || value.shiftName === null || typeof value.shiftName === "string") &&
    (!("shiftSchedule" in value) || value.shiftSchedule === null || typeof value.shiftSchedule === "string") &&
    (!("designation" in value) || typeof value.designation === "string") &&
    (!("departmentId" in value) || value.departmentId === null || typeof value.departmentId === "string") &&
    (!("status" in value) || isEmployeeStatus(value.status)) &&
    (!("joiningDate" in value) || typeof value.joiningDate === "string") &&
    (!("impersonatedBy" in value) || typeof value.impersonatedBy === "string")
  );
}
