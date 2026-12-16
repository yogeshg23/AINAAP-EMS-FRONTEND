import { isApiErrorPayload } from "./types/api";
import {
  isAttendanceCorrection,
  isAttendanceRecord,
  type AttendanceCorrection,
  type AttendanceCorrectionInput,
  type AttendanceRecord,
} from "./types/attendance";
import type {
  AcceptEmployeeInvitationInput,
  CreateEmployeeInvitationInput,
  EmployeeInvitation,
  EmployeeInvitationDirectory,
  InvitationVerifyResult,
  LoginCredentials,
  PasswordResetVerifyResult,
  UserRole,
} from "./types/auth";
import {
  isEmployee,
  type Employee,
  type OnboardEmployeeInput,
  type UpdateEmployeeAdminInput,
  type UpdateEmployeeDesignationInput,
  type UpdateOwnProfileInput,
} from "./types/employee";
import {
  isEmployeeLeaveBalanceReport,
  isLeavePolicy,
  isLeaveRequest,
  isSandwichPolicy,
  isTeamLeaveBalancesReport,
  type AdjustLeaveBalanceInput,
  type EmployeeLeaveBalanceReport,
  type LeavePolicy,
  type LeaveRequest,
  type LeaveRequestInput,
  type LeaveRequestStatus,
  type SandwichPolicy,
  type TeamLeaveBalancesReport,
  type UpdateLeavePolicyInput,
} from "./types/leave";
import { parseShiftConfiguration, parseShiftConfigurations, type ShiftConfiguration, type ShiftConfigurationInput } from "./types/shift";
import {
  isCompanyBrand,
  isCompanySettings,
  type CompanyBrand,
  type CompanySettings,
  type UpdateCompanySettingsInput,
} from "./types/company-settings";
import {
  isRemoteConfigClientPayload,
  isRemoteConfigDashboard,
  type RemoteConfigClientPayload,
  type RemoteConfigDashboard,
  type UpsertRemoteConfigParameterInput,
} from "./types/remote-config";
import {
  isProjectMeetingRecord,
  isProjectRecord,
  type CreateProjectInput,
  type CreateProjectMeetingInput,
  type ProjectCategory,
  type ProjectMeetingRecord,
  type ProjectRecord,
  type UpdateProjectInput,
  type UpdateProjectMeetingInput,
} from "./types/projects";
import {
  isEmployeeComparisonReport,
  isIndividualEmployeeReport,
  isProjectTimelineItem,
  isReportsOverview,
  type CreateProjectTimelineInput,
  type EmployeeComparisonReport,
  type IndividualEmployeeReport,
  type ProjectTimelineItem,
  type ReportsOverview,
} from "./types/reports";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type PayloadParser<T> = (payload: unknown) => T;

function parseEmployee(payload: unknown): Employee {
  if (!isEmployee(payload)) {
    throw new ApiError("The HRMS API returned an invalid employee profile.", 502);
  }
  return payload;
}

function parseEmployees(payload: unknown): Employee[] {
  if (!Array.isArray(payload) || !payload.every(isEmployee)) {
    throw new ApiError("The HRMS API returned an invalid employee list.", 502);
  }
  return payload;
}

async function request<T>(path: string, parse: PayloadParser<T>, init?: RequestInit): Promise<T> {
  const isFormData = typeof FormData !== "undefined" && init?.body instanceof FormData;
  const response = await fetch(path, {
    ...init,
    credentials: "same-origin",
    headers: {
      ...(init?.body && !isFormData ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message = isApiErrorPayload(payload)
      ? Array.isArray(payload.message)
        ? payload.message.join(" ")
        : payload.message || "Something went wrong. Please try again."
      : "Something went wrong. Please try again.";
    throw new ApiError(message, response.status);
  }

  return parse(payload);
}

async function authenticate(path: string, body: unknown): Promise<Employee> {
  const payload = await request(path, (responsePayload) => responsePayload, {
    method: "POST",
    body: JSON.stringify(body),
  });

  if (payload && typeof payload === "object") {
    if ("user" in payload && isEmployee(payload.user)) return payload.user;
    if ("employee" in payload && isEmployee(payload.employee)) return payload.employee;
    if ("profile" in payload && isEmployee(payload.profile)) return payload.profile;
    if (isEmployee(payload)) {
      return payload;
    }
  }

  // Login stores the token in an HttpOnly cookie; resolve the profile through /me.
  return request("/api/backend/auth/me", parseEmployee);
}

export const hrmsApi = {
  me: () => request("/api/backend/auth/me", parseEmployee),
  login: (credentials: LoginCredentials) =>
    authenticate("/api/backend/auth/login", credentials),
  employeeInvitations: () =>
    request("/api/backend/auth/invitations", (payload): EmployeeInvitationDirectory => {
      if (
        payload &&
        typeof payload === "object" &&
        "configured" in payload &&
        typeof payload.configured === "boolean" &&
        "invitations" in payload &&
        Array.isArray(payload.invitations)
      ) {
        return payload as EmployeeInvitationDirectory;
      }
      throw new ApiError("The HRMS API returned an invalid invitations directory.", 502);
    }),
  createEmployeeInvitation: (input: CreateEmployeeInvitationInput) =>
    request("/api/backend/auth/invitations", (payload): EmployeeInvitation => {
      if (
        payload && typeof payload === "object" &&
        "email" in payload && typeof payload.email === "string" &&
        "invitationUrl" in payload && typeof payload.invitationUrl === "string" &&
        "expiresAt" in payload && typeof payload.expiresAt === "string" &&
        "emailSent" in payload && typeof payload.emailSent === "boolean"
      ) {
        return payload as EmployeeInvitation;
      }
      throw new ApiError("The HRMS API returned an invalid invitation.", 502);
    }, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  resendEmployeeInvitation: (id: string) =>
    request(`/api/backend/auth/invitations/${encodeURIComponent(id)}/resend`, (payload): EmployeeInvitation => {
      if (
        payload && typeof payload === "object" &&
        "email" in payload && typeof payload.email === "string" &&
        "invitationUrl" in payload && typeof payload.invitationUrl === "string" &&
        "expiresAt" in payload && typeof payload.expiresAt === "string" &&
        "emailSent" in payload && typeof payload.emailSent === "boolean"
      ) {
        return payload as EmployeeInvitation;
      }
      throw new ApiError("The HRMS API returned an invalid resend response.", 502);
    }, { method: "POST" }),
  revokeEmployeeInvitation: (id: string) =>
    request(`/api/backend/auth/invitations/${encodeURIComponent(id)}`, (payload) => {
      if (payload && typeof payload === "object" && "success" in payload && payload.success === true) {
        return { success: true };
      }
      throw new ApiError("The HRMS API returned an invalid revoke response.", 502);
    }, { method: "DELETE" }),
  verifyEmployeeInvitation: (token: string) =>
    request(`/api/backend/auth/invitations/verify/${encodeURIComponent(token)}`, (payload): InvitationVerifyResult => {
      if (payload && typeof payload === "object" && "valid" in payload && typeof payload.valid === "boolean") {
        return payload as InvitationVerifyResult;
      }
      throw new ApiError("The HRMS API returned an invalid invitation check.", 502);
    }),
  acceptEmployeeInvitation: (input: AcceptEmployeeInvitationInput) =>
    authenticate("/api/backend/auth/invitations/accept", input),
  signup: (input: OnboardEmployeeInput) =>
    authenticate("/api/backend/auth/signup", input),
  logout: () => request("/api/session/logout", (payload) => {
    if (payload && typeof payload === "object" && "success" in payload && payload.success === true) {
      return { success: true };
    }
    throw new ApiError("The logout request returned an invalid response.", 502);
  }, { method: "POST" }),
  changePassword: (input: { currentPassword: string; newPassword: string }) =>
    request("/api/backend/auth/change-password", (payload) => {
      if (payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string") {
        return { message: payload.message };
      }
      throw new ApiError("The HRMS API returned an invalid password change response.", 502);
    }, { method: "POST", body: JSON.stringify(input) }),
  forgotPassword: (email: string) =>
    request("/api/backend/auth/forgot-password", (payload) => {
      if (payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string") {
        return {
          message: payload.message,
          emailSent: "emailSent" in payload ? Boolean(payload.emailSent) : false,
        };
      }
      throw new ApiError("The HRMS API returned an invalid password reset response.", 502);
    }, { method: "POST", body: JSON.stringify({ email }) }),
  verifyPasswordReset: (token: string) =>
    request(`/api/backend/auth/reset-password/verify/${encodeURIComponent(token)}`, (payload): PasswordResetVerifyResult => {
      if (payload && typeof payload === "object" && "valid" in payload && typeof payload.valid === "boolean") {
        return payload as PasswordResetVerifyResult;
      }
      throw new ApiError("The HRMS API returned an invalid reset token verification.", 502);
    }),
  resetPassword: (input: { token: string; newPassword: string }) =>
    request("/api/backend/auth/reset-password", (payload) => {
      if (payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string") {
        return { message: payload.message };
      }
      throw new ApiError("The HRMS API returned an invalid password reset confirmation.", 502);
    }, { method: "POST", body: JSON.stringify(input) }),
  employees: () => request("/api/backend/employees", parseEmployees),
  activeEmployees: () => request("/api/backend/auth/employees", parseEmployees),
  impersonate: (uid: string) =>
    authenticate(`/api/backend/auth/impersonate/${encodeURIComponent(uid)}`, {}),
  restoreSuperadminSession: () =>
    request("/api/session/restore-impersonation", (payload) => {
      if (payload && typeof payload === "object" && "success" in payload && payload.success === true) {
        return { success: true };
      }
      throw new ApiError("Unable to restore the superadmin session.", 401);
    }, { method: "POST" }),
  onboard: (input: OnboardEmployeeInput) =>
    request("/api/backend/employees", parseEmployee, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateProfile: (uid: string, input: UpdateOwnProfileInput) =>
    request(`/api/backend/employees/${encodeURIComponent(uid)}`, parseEmployee, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  uploadProfilePhoto: (uid: string, photo: File) => {
    const body = new FormData();
    body.set("photo", photo);
    return request(`/api/backend/employees/${encodeURIComponent(uid)}/profile-photo`, parseEmployee, {
      method: "PATCH",
      body,
    });
  },
  updateDesignation: (uid: string, input: UpdateEmployeeDesignationInput) =>
    request(`/api/backend/employees/${encodeURIComponent(uid)}/designation`, parseEmployee, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  updateEmployeeAdmin: (uid: string, input: UpdateEmployeeAdminInput) =>
    request(`/api/backend/employees/${encodeURIComponent(uid)}`, parseEmployee, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  assignEmployeeShift: (shiftId: string, uid: string) =>
    request(`/api/backend/shifts/${encodeURIComponent(shiftId)}/employees/${encodeURIComponent(uid)}`, (payload) => {
      if (payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string") {
        return { message: payload.message };
      }
      throw new ApiError("The HRMS API returned an invalid shift assignment response.", 502);
    }, { method: "PUT", body: JSON.stringify({}) }),
  unassignEmployeeShift: (uid: string) =>
    request(`/api/backend/shifts/employees/${encodeURIComponent(uid)}/assignment`, (payload) => {
      if (payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string") {
        return { message: payload.message };
      }
      throw new ApiError("The HRMS API returned an invalid shift unassignment response.", 502);
    }, { method: "DELETE" }),
  attendanceList: () => request("/api/backend/attendance", (payload): AttendanceRecord[] => {
    if (!Array.isArray(payload) || !payload.every(isAttendanceRecord)) {
      throw new ApiError("The HRMS API returned an invalid attendance directory.", 502);
    }
    return payload;
  }),
  attendanceToday: () => request("/api/backend/attendance/today", (payload): AttendanceRecord => {
    if (!isAttendanceRecord(payload)) {
      throw new ApiError("The HRMS API returned an invalid attendance record.", 502);
    }
    return payload;
  }),
  clockIn: () => request("/api/backend/attendance/clock-in", (payload): AttendanceRecord => {
    if (!isAttendanceRecord(payload)) {
      throw new ApiError("The HRMS API returned an invalid attendance record.", 502);
    }
    return payload;
  }, { method: "POST", body: JSON.stringify({}) }),
  startBreak: () => request("/api/backend/attendance/break/start", (payload): AttendanceRecord => {
    if (!isAttendanceRecord(payload)) {
      throw new ApiError("The HRMS API returned an invalid attendance record.", 502);
    }
    return payload;
  }, { method: "POST", body: JSON.stringify({}) }),
  endBreak: () => request("/api/backend/attendance/break/end", (payload): AttendanceRecord => {
    if (!isAttendanceRecord(payload)) {
      throw new ApiError("The HRMS API returned an invalid attendance record.", 502);
    }
    return payload;
  }, { method: "POST", body: JSON.stringify({}) }),
  clockOut: () => request("/api/backend/attendance/clock-out", (payload): AttendanceRecord => {
    if (!isAttendanceRecord(payload)) {
      throw new ApiError("The HRMS API returned an invalid attendance record.", 502);
    }
    return payload;
  }, { method: "POST", body: JSON.stringify({}) }),
  attendanceMine: () => request("/api/backend/attendance/mine", (payload): AttendanceRecord[] => {
    if (!Array.isArray(payload) || !payload.every(isAttendanceRecord)) {
      throw new ApiError("The HRMS API returned an invalid attendance history.", 502);
    }
    return payload;
  }),
  attendanceCorrections: () => request("/api/backend/attendance/correction", (payload): AttendanceCorrection[] => {
    if (!Array.isArray(payload) || !payload.every(isAttendanceCorrection)) {
      throw new ApiError("The HRMS API returned an invalid attendance correction directory.", 502);
    }
    return payload;
  }),
  reviewAttendanceCorrection: (id: string, status: "approved" | "rejected", reviewNote?: string) =>
    request(`/api/backend/attendance/correction/${encodeURIComponent(id)}/review`, (payload): AttendanceCorrection => {
      if (!isAttendanceCorrection(payload)) {
        throw new ApiError("The HRMS API returned an invalid reviewed correction.", 502);
      }
      return payload;
    }, {
      method: "PATCH",
      body: JSON.stringify({
        status,
        ...(reviewNote?.trim() ? { reviewNote: reviewNote.trim() } : {}),
      }),
    }),
  cancelAttendanceCorrection: (id: string) =>
    request(`/api/backend/attendance/correction/${encodeURIComponent(id)}`, (payload) => {
      if (payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string") {
        return { message: payload.message };
      }
      throw new ApiError("The HRMS API returned an invalid correction cancellation response.", 502);
    }, { method: "DELETE" }),
  attendanceCorrectionsMine: () => request("/api/backend/attendance/correction/mine", (payload): AttendanceCorrection[] => {
    if (!Array.isArray(payload) || !payload.every(isAttendanceCorrection)) {
      throw new ApiError("The HRMS API returned an invalid attendance correction list.", 502);
    }
    return payload;
  }),
  correctAttendance: (input: AttendanceCorrectionInput) =>
    request("/api/backend/attendance/correction", (payload): AttendanceCorrection => {
      if (!isAttendanceCorrection(payload)) {
        throw new ApiError("The HRMS API returned an invalid attendance correction record.", 502);
      }
      return payload;
    }, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  sandwichPolicy: () => request("/api/backend/leave-requests/sandwich-policy", (payload): SandwichPolicy => {
    if (!isSandwichPolicy(payload)) {
      throw new ApiError("The HRMS API returned an invalid sandwich leave policy.", 502);
    }
    return payload;
  }),
  updateSandwichPolicy: (enabled: boolean) =>
    request("/api/backend/leave-requests/sandwich-policy", (payload): SandwichPolicy => {
      if (!isSandwichPolicy(payload)) {
        throw new ApiError("The HRMS API returned an invalid sandwich leave policy.", 502);
      }
      return payload;
    }, { method: "PUT", body: JSON.stringify({ enabled }) }),
  leavePolicies: () => request("/api/backend/leave-requests/policies", (payload): LeavePolicy[] => {
    if (!Array.isArray(payload) || !payload.every(isLeavePolicy)) {
      throw new ApiError("The HRMS API returned an invalid leave policy list.", 502);
    }
    return payload;
  }),
  updateLeavePolicy: (leaveType: string, input: UpdateLeavePolicyInput) =>
    request(`/api/backend/leave-requests/policies/${encodeURIComponent(leaveType)}`, (payload): LeavePolicy => {
      if (!isLeavePolicy(payload)) {
        throw new ApiError("The HRMS API returned an invalid leave policy.", 502);
      }
      return payload;
    }, { method: "PUT", body: JSON.stringify(input) }),
  leaveBalances: (year?: number) => {
    const query = year ? `?year=${encodeURIComponent(String(year))}` : "";
    return request(`/api/backend/leave-requests/balances${query}`, (payload): EmployeeLeaveBalanceReport => {
      if (!isEmployeeLeaveBalanceReport(payload)) {
        throw new ApiError("The HRMS API returned an invalid leave balance report.", 502);
      }
      return payload;
    });
  },
  teamLeaveBalances: (year?: number) => {
    const query = year ? `?year=${encodeURIComponent(String(year))}` : "";
    return request(`/api/backend/leave-requests/balances/team${query}`, (payload): TeamLeaveBalancesReport => {
      if (!isTeamLeaveBalancesReport(payload)) {
        throw new ApiError("The HRMS API returned an invalid team leave balance report.", 502);
      }
      return payload;
    });
  },
  adjustEmployeeLeaveBalance: (uid: string, input: AdjustLeaveBalanceInput) =>
    request(`/api/backend/leave-requests/balances/employees/${encodeURIComponent(uid)}`, (payload): EmployeeLeaveBalanceReport => {
      if (!isEmployeeLeaveBalanceReport(payload)) {
        throw new ApiError("The HRMS API returned an invalid employee leave balance report.", 502);
      }
      return payload;
    }, { method: "PUT", body: JSON.stringify(input) }),
  leaveRequests: () => request("/api/backend/leave-requests", (payload): LeaveRequest[] => {
    if (!Array.isArray(payload) || !payload.every(isLeaveRequest)) {
      throw new ApiError("The HRMS API returned an invalid leave request list.", 502);
    }
    return payload;
  }),
  createLeaveRequest: (input: LeaveRequestInput) => request("/api/backend/leave-requests", (payload): LeaveRequest => {
    if (!isLeaveRequest(payload)) {
      throw new ApiError("The HRMS API returned an invalid leave request.", 502);
    }
    return payload;
  }, { method: "POST", body: JSON.stringify(input) }),
  updateLeaveRequest: (id: string, input: Partial<LeaveRequestInput>) =>
    request(`/api/backend/leave-requests/${encodeURIComponent(id)}`, (payload): LeaveRequest => {
      if (!isLeaveRequest(payload)) {
        throw new ApiError("The HRMS API returned an invalid updated leave request.", 502);
      }
      return payload;
    }, { method: "PATCH", body: JSON.stringify(input) }),
  reviewLeaveRequest: (
    id: string,
    status: LeaveRequestStatus.APPROVED | LeaveRequestStatus.REJECTED,
    reviewNote?: string,
  ) =>
    request(`/api/backend/leave-requests/${encodeURIComponent(id)}/review`, (payload): LeaveRequest => {
      if (!isLeaveRequest(payload)) {
        throw new ApiError("The HRMS API returned an invalid reviewed leave request.", 502);
      }
      return payload;
    }, {
      method: "PUT",
      body: JSON.stringify({
        status,
        ...(reviewNote?.trim() ? { reviewNote: reviewNote.trim() } : {}),
      }),
    }),
  cancelLeaveRequest: (id: string) => request(`/api/backend/leave-requests/${encodeURIComponent(id)}`, (payload) => {
    if (payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string") {
      return { message: payload.message };
    }
    throw new ApiError("The HRMS API returned an invalid cancellation response.", 502);
  }, { method: "DELETE" }),
  updateEmployeeRoles: (uid: string, roles: UserRole[]) => request(`/api/backend/auth/users/${encodeURIComponent(uid)}/roles`, parseEmployee, {
    method: "PUT",
    body: JSON.stringify({ roles }),
  }),
  deactivateEmployee: (uid: string) => request(`/api/backend/employees/${encodeURIComponent(uid)}`, (payload) => {
    if (payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string") {
      return { message: payload.message };
    }
    throw new ApiError("The HRMS API returned an invalid deactivation response.", 502);
  }, { method: "DELETE" }),
  shifts: () => request("/api/backend/shifts", (payload): ShiftConfiguration[] => {
    const shifts = parseShiftConfigurations(payload);
    if (!shifts) throw new ApiError("The HRMS API returned an invalid shift list.", 502);
    return shifts;
  }),
  createShift: (input: ShiftConfigurationInput) => request("/api/backend/shifts", (payload): ShiftConfiguration => {
    const shift = parseShiftConfiguration(payload);
    if (!shift) throw new ApiError("The HRMS API returned an invalid shift configuration.", 502);
    return shift;
  }, { method: "POST", body: JSON.stringify(input) }),
  updateShift: (id: string, input: ShiftConfigurationInput) => request(`/api/backend/shifts/${encodeURIComponent(id)}`, (payload): ShiftConfiguration => {
    const shift = parseShiftConfiguration(payload);
    if (!shift) throw new ApiError("The HRMS API returned an invalid shift configuration.", 502);
    return shift;
  }, { method: "PATCH", body: JSON.stringify(input) }),
  deleteShift: (id: string) => request(`/api/backend/shifts/${encodeURIComponent(id)}`, (payload) => {
    if (payload === null || (payload && typeof payload === "object" && ("success" in payload && payload.success === true || "message" in payload && typeof payload.message === "string"))) {
      return true;
    }
    throw new ApiError("The HRMS API returned an invalid shift deletion response.", 502);
  }, { method: "DELETE" }),
  reportsOverview: (params?: { month?: string; year?: number }) => {
    const search = new URLSearchParams();
    if (params?.month) search.set("month", params.month);
    if (params?.year) search.set("year", String(params.year));
    const query = search.toString();
    return request(`/api/backend/reports/overview${query ? `?${query}` : ""}`, (payload): ReportsOverview => {
      if (!isReportsOverview(payload)) {
        throw new ApiError("The HRMS API returned an invalid reports overview.", 502);
      }
      return payload;
    });
  },
  individualEmployeeReport: (uid: string, params?: { month?: string; year?: number }) => {
    const search = new URLSearchParams();
    if (params?.month) search.set("month", params.month);
    if (params?.year) search.set("year", String(params.year));
    const query = search.toString();
    return request(
      `/api/backend/reports/employees/${encodeURIComponent(uid)}${query ? `?${query}` : ""}`,
      (payload): IndividualEmployeeReport => {
        if (!isIndividualEmployeeReport(payload)) {
          throw new ApiError("The HRMS API returned an invalid individual employee report.", 502);
        }
        return payload;
      },
    );
  },
  compareEmployeesReport: (params: { uids?: string[]; month?: string; year?: number }) => {
    const search = new URLSearchParams();
    if (params.uids?.length) search.set("uids", params.uids.join(","));
    if (params.month) search.set("month", params.month);
    if (params.year) search.set("year", String(params.year));
    const query = search.toString();
    return request(`/api/backend/reports/compare${query ? `?${query}` : ""}`, (payload): EmployeeComparisonReport => {
      if (!isEmployeeComparisonReport(payload)) {
        throw new ApiError("The HRMS API returned an invalid employee comparison report.", 502);
      }
      return payload;
    });
  },
  createProjectTimeline: (input: CreateProjectTimelineInput) =>
    request("/api/backend/reports/projects", (payload): ProjectTimelineItem => {
      if (!isProjectTimelineItem(payload)) {
        throw new ApiError("The HRMS API returned an invalid project timeline entry.", 502);
      }
      return payload;
    }, { method: "POST", body: JSON.stringify(input) }),
  updateProjectTimeline: (id: string, input: Partial<CreateProjectTimelineInput>) =>
    request(`/api/backend/reports/projects/${encodeURIComponent(id)}`, (payload): ProjectTimelineItem => {
      if (!isProjectTimelineItem(payload)) {
        throw new ApiError("The HRMS API returned an invalid updated project timeline entry.", 502);
      }
      return payload;
    }, { method: "PATCH", body: JSON.stringify(input) }),
  deleteProjectTimeline: (id: string) =>
    request(`/api/backend/reports/projects/${encodeURIComponent(id)}`, (payload) => {
      if (payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string") {
        return { message: payload.message };
      }
      throw new ApiError("The HRMS API returned an invalid project deletion response.", 502);
    }, { method: "DELETE" }),
  companyBrand: () =>
    request("/api/backend/company-settings/brand", (payload): CompanyBrand => {
      if (!isCompanyBrand(payload)) {
        throw new ApiError("The HRMS API returned invalid company brand data.", 502);
      }
      return payload;
    }),
  companySettings: () =>
    request("/api/backend/company-settings", (payload): CompanySettings => {
      if (!isCompanySettings(payload)) {
        throw new ApiError("The HRMS API returned invalid company settings.", 502);
      }
      return payload;
    }),
  updateCompanySettings: (input: UpdateCompanySettingsInput) =>
    request("/api/backend/company-settings", (payload): CompanySettings => {
      if (!isCompanySettings(payload)) {
        throw new ApiError("The HRMS API returned invalid company settings.", 502);
      }
      return payload;
    }, { method: "PUT", body: JSON.stringify(input) }),
  uploadCompanyLogo: (logo: File) => {
    const body = new FormData();
    body.set("logo", logo);
    return request("/api/backend/company-settings/logo", (payload): CompanySettings => {
      if (!isCompanySettings(payload)) {
        throw new ApiError("The HRMS API returned invalid company settings.", 502);
      }
      return payload;
    }, { method: "PATCH", body });
  },
  removeCompanyLogo: () =>
    request("/api/backend/company-settings/logo", (payload): CompanySettings => {
      if (!isCompanySettings(payload)) {
        throw new ApiError("The HRMS API returned invalid company settings.", 502);
      }
      return payload;
    }, { method: "DELETE" }),
  projects: (category?: ProjectCategory) => {
    const query = category ? `?category=${encodeURIComponent(category)}` : "";
    return request(`/api/backend/projects${query}`, (payload): ProjectRecord[] => {
      if (!Array.isArray(payload) || !payload.every(isProjectRecord)) {
        throw new ApiError("The HRMS API returned an invalid projects list.", 502);
      }
      return payload;
    });
  },
  createProject: (input: CreateProjectInput) =>
    request("/api/backend/projects", (payload): ProjectRecord => {
      if (!isProjectRecord(payload)) {
        throw new ApiError("The HRMS API returned an invalid project record.", 502);
      }
      return payload;
    }, { method: "POST", body: JSON.stringify(input) }),
  updateProject: (id: string, input: UpdateProjectInput) =>
    request(`/api/backend/projects/${encodeURIComponent(id)}`, (payload): ProjectRecord => {
      if (!isProjectRecord(payload)) {
        throw new ApiError("The HRMS API returned an invalid updated project record.", 502);
      }
      return payload;
    }, { method: "PATCH", body: JSON.stringify(input) }),
  deleteProject: (id: string) =>
    request(`/api/backend/projects/${encodeURIComponent(id)}`, (payload) => {
      if (payload && typeof payload === "object" && "success" in payload && payload.success === true) {
        return { success: true };
      }
      throw new ApiError("The HRMS API returned an invalid project deletion response.", 502);
    }, { method: "DELETE" }),
  projectMeetings: () =>
    request("/api/backend/projects/meetings", (payload): ProjectMeetingRecord[] => {
      if (!Array.isArray(payload) || !payload.every(isProjectMeetingRecord)) {
        throw new ApiError("The HRMS API returned an invalid project meetings list.", 502);
      }
      return payload;
    }),
  createProjectMeeting: (input: CreateProjectMeetingInput) =>
    request("/api/backend/projects/meetings", (payload): ProjectMeetingRecord => {
      if (!isProjectMeetingRecord(payload)) {
        throw new ApiError("The HRMS API returned an invalid project meeting.", 502);
      }
      return payload;
    }, { method: "POST", body: JSON.stringify(input) }),
  updateProjectMeeting: (id: string, input: UpdateProjectMeetingInput) =>
    request(`/api/backend/projects/meetings/${encodeURIComponent(id)}`, (payload): ProjectMeetingRecord => {
      if (!isProjectMeetingRecord(payload)) {
        throw new ApiError("The HRMS API returned an invalid updated project meeting.", 502);
      }
      return payload;
    }, { method: "PATCH", body: JSON.stringify(input) }),
  deleteProjectMeeting: (id: string) =>
    request(`/api/backend/projects/meetings/${encodeURIComponent(id)}`, (payload) => {
      if (payload && typeof payload === "object" && "success" in payload && payload.success === true) {
        return { success: true };
      }
      throw new ApiError("The HRMS API returned an invalid meeting deletion response.", 502);
    }, { method: "DELETE" }),
  publicRemoteConfig: () =>
    request("/api/backend/remote-config/public", (payload): RemoteConfigClientPayload => {
      if (!isRemoteConfigClientPayload(payload)) {
        throw new ApiError("The HRMS API returned an invalid public remote config payload.", 502);
      }
      return payload;
    }),
  clientRemoteConfig: (role?: UserRole) => {
    const query = role ? `?role=${encodeURIComponent(role)}` : "";
    return request(`/api/backend/remote-config/client${query}`, (payload): RemoteConfigClientPayload => {
      if (!isRemoteConfigClientPayload(payload)) {
        throw new ApiError("The HRMS API returned an invalid client remote config payload.", 502);
      }
      return payload;
    });
  },
  remoteConfigDashboard: () =>
    request("/api/backend/remote-config", (payload): RemoteConfigDashboard => {
      if (!isRemoteConfigDashboard(payload)) {
        throw new ApiError("The HRMS API returned an invalid remote config dashboard payload.", 502);
      }
      return payload;
    }),
  upsertRemoteConfigParameter: (input: UpsertRemoteConfigParameterInput, existingKey?: string) =>
    request(
      existingKey
        ? `/api/backend/remote-config/parameters/${encodeURIComponent(existingKey)}`
        : "/api/backend/remote-config/parameters",
      (payload): RemoteConfigDashboard => {
        if (!isRemoteConfigDashboard(payload)) {
          throw new ApiError("The HRMS API returned an invalid remote config dashboard payload.", 502);
        }
        return payload;
      },
      { method: existingKey ? "PATCH" : "POST", body: JSON.stringify(input) },
    ),
  deleteRemoteConfigParameter: (key: string) =>
    request(`/api/backend/remote-config/parameters/${encodeURIComponent(key)}`, (payload): RemoteConfigDashboard => {
      if (!isRemoteConfigDashboard(payload)) {
        throw new ApiError("The HRMS API returned an invalid remote config dashboard payload.", 502);
      }
      return payload;
    }, { method: "DELETE" }),
  publishRemoteConfig: (changeSummary?: string) =>
    request("/api/backend/remote-config/publish", (payload): RemoteConfigDashboard => {
      if (!isRemoteConfigDashboard(payload)) {
        throw new ApiError("The HRMS API returned an invalid remote config dashboard payload.", 502);
      }
      return payload;
    }, { method: "POST", body: JSON.stringify({ changeSummary }) }),
  rollbackRemoteConfig: (version: number) =>
    request(`/api/backend/remote-config/rollback/${version}`, (payload): RemoteConfigDashboard => {
      if (!isRemoteConfigDashboard(payload)) {
        throw new ApiError("The HRMS API returned an invalid remote config dashboard payload.", 502);
      }
      return payload;
    }, { method: "POST" }),
};