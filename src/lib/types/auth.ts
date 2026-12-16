export enum UserRole {
  SUPERADMIN = "superadmin",
  ADMIN = "admin",
  EMPLOYEE = "employee",
}

export type LoginCredentials = {
  email: string;
  password: string;
};

export type CreateEmployeeInvitationInput = {
  email: string;
  employeeCode?: string;
  designation?: string;
  welcomeNote?: string;
  roles?: UserRole[];
};

export type EmployeeInvitation = {
  id?: string;
  email: string;
  invitationUrl: string;
  expiresAt: string;
  emailSent: boolean;
  designation?: string | null;
  employeeCode?: string | null;
  roles?: UserRole[];
};

export type EmployeeInvitationListItem = {
  id: string;
  email: string;
  employeeCode: string | null;
  designation: string | null;
  roles: UserRole[];
  invitedByName: string | null;
  status: "pending" | "accepted" | "expired";
  expiresAt: string;
  acceptedAt: string | null;
  lastSentAt: string | null;
  createdAt: string | null;
};

export type EmployeeInvitationDirectory = {
  configured: boolean;
  sender: string | null;
  invitations: EmployeeInvitationListItem[];
};

export type InvitationVerifyResult =
  | { valid: false; reason: "invalid" | "accepted" | "expired" }
  | {
      valid: true;
      email: string;
      companyName: string;
      invitedByName: string;
      designation: string | null;
      employeeCode: string | null;
      roles: UserRole[];
      welcomeNote: string | null;
      expiresAt: string;
    };

export type AcceptEmployeeInvitationInput = {
  token: string;
  name: string;
  password: string;
  phone?: string;
};

export type PasswordResetVerifyResult =
  | { valid: false; reason: "invalid" | "used" | "expired" }
  | { valid: true; email: string; expiresAt: string };

export function isUserRole(value: unknown): value is UserRole {
  return Object.values(UserRole).some((role) => role === value);
}
