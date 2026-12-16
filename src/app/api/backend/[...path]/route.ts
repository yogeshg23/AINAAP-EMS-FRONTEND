import { cookies } from "next/headers";
import { Permission, hasPermission } from "@/lib/permissions";
import { isEmployee, type Employee } from "@/lib/types/employee";
import { isBackendAuthPayload, isBackendObject, type BackendRouteContext } from "./types";

const SESSION_COOKIE = "hrms_session";
const SUPERADMIN_SESSION_COOKIE = "hrms_superadmin_session";
const allowedRoutes = new Set([
  "auth/login",
  "auth/signup",
  "auth/invitations",
  "auth/invitations/accept",
  "auth/employees",
  "auth/me",
  "auth/change-password",
  "auth/forgot-password",
  "auth/reset-password",
  "employees",
  "attendance",
  "attendance/today",
  "attendance/clock-in",
  "attendance/clock-out",
  "attendance/break/start",
  "attendance/break/end",
  "attendance/mine",
  "attendance/correction",
  "attendance/correction/mine",
  "leave-requests",
  "leave-requests/policies",
  "leave-requests/sandwich-policy",
  "leave-requests/balances",
  "leave-requests/balances/team",
  "reports/overview",
  "reports/compare",
  "reports/projects",
  "projects",
  "projects/meetings",
  "company-settings",
  "company-settings/brand",
  "company-settings/logo",
  "remote-config",
  "remote-config/public",
  "remote-config/client",
  "remote-config/parameters",
  "remote-config/publish",
  "shifts",
]);

function parseEmployee(payload: unknown): Employee | null {
  if (isEmployee(payload)) return payload;
  if (!isBackendObject(payload)) return null;
  for (const key of ["user", "employee", "profile"]) {
    const candidate = payload[key];
    if (isEmployee(candidate)) return candidate;
  }
  return null;
}

function requiredPermission(path: string[], method: string): Permission | null {
  const route = path.join("/");
  if (path[0] === "shifts") return Permission.MANAGE_SHIFTS;
  if (method === "GET") {
    if (route === "employees" || route === "auth/employees" || route === "auth/invitations") return Permission.MANAGE_EMPLOYEES;
    if (route === "attendance") return Permission.ATTENDANCE_VIEW_ALL;
    if (route === "attendance/mine" || route === "attendance/today" || route === "attendance/correction/mine") return Permission.ATTENDANCE_VIEW_OWN;
    if (route === "attendance/correction") return Permission.ATTENDANCE_VIEW_ALL;
    if (route === "leave-requests" || route === "leave-requests/policies" || route === "leave-requests/sandwich-policy" || route === "leave-requests/balances") return Permission.LEAVE_VIEW_OWN;
    if (route === "leave-requests/balances/team") return Permission.LEAVE_MANAGE;
    if (route === "reports/overview" || route === "reports/projects") return Permission.REPORTS_VIEW_OWN;
    if (route === "reports/compare") return Permission.REPORTS_VIEW_ALL;
    if (path[0] === "reports" && path[1] === "employees" && path.length === 3) return Permission.REPORTS_VIEW_OWN;
    if (route === "projects" || route === "projects/meetings") return Permission.PROJECTS_VIEW;
    if (route === "company-settings" || route === "remote-config") return Permission.COMPANY_SETTINGS_VIEW;
  }
  if (method === "POST") {
    if (route === "employees" || route === "auth/invitations" || route === "auth/employees" || (path[0] === "auth" && path[1] === "invitations" && path.length === 4 && path[3] === "resend")) return Permission.MANAGE_EMPLOYEES;
    if (path[0] === "auth" && path[1] === "impersonate") return Permission.MANAGE_ROLES;
    if (["attendance/clock-in", "attendance/clock-out", "attendance/break/start", "attendance/break/end"].includes(route)) return Permission.ATTENDANCE_CLOCK;
    if (route === "attendance/correction") return Permission.ATTENDANCE_VIEW_OWN;
    if (route === "leave-requests") return Permission.LEAVE_APPLY;
    if (route === "reports/projects") return Permission.REPORTS_VIEW_OWN;
    if (route === "projects" || route === "projects/meetings") return Permission.PROJECTS_MANAGE;
    if (route === "remote-config/parameters" || route === "remote-config/publish" || (path[0] === "remote-config" && path[1] === "rollback" && path.length === 3)) {
      return Permission.COMPANY_SETTINGS_MANAGE;
    }
  }
  if (method === "PATCH") {
    if (path[0] === "attendance" && path[1] === "correction" && path.at(-1) === "review") return Permission.ATTENDANCE_EDIT;
    if (path[0] === "employees" && path[2] === "designation") return Permission.MANAGE_EMPLOYEES;
    if (path[0] === "leave-requests" && path.length === 2) return Permission.LEAVE_APPLY;
    if (path[0] === "reports" && path[1] === "projects" && path.length === 3) return Permission.REPORTS_VIEW_OWN;
    if (path[0] === "projects" && path[1] === "meetings" && path.length === 3) return Permission.PROJECTS_MANAGE;
    if (path[0] === "projects" && path.length === 2 && path[1] !== "meetings") return Permission.PROJECTS_VIEW;
    if (route === "company-settings" || route === "company-settings/logo") return Permission.COMPANY_SETTINGS_MANAGE;
    if (path[0] === "remote-config" && path[1] === "parameters" && path.length === 3) return Permission.COMPANY_SETTINGS_MANAGE;
  }
  if (method === "PUT") {
    if (path[0] === "auth" && path[1] === "users" && path.at(-1) === "roles") return Permission.MANAGE_ROLES;
    if (path[0] === "leave-requests" && path.at(-1) === "review") return Permission.LEAVE_MANAGE;
    if (route === "leave-requests/sandwich-policy") return Permission.LEAVE_MANAGE;
    if (path[0] === "leave-requests" && path[1] === "policies" && path.length === 3) return Permission.LEAVE_MANAGE;
    if (path[0] === "leave-requests" && path[1] === "balances" && path[2] === "employees" && path.length === 4) return Permission.LEAVE_MANAGE;
    if (route === "company-settings") return Permission.COMPANY_SETTINGS_MANAGE;
  }
  if (method === "DELETE") {
    if (path[0] === "employees" || (path[0] === "auth" && path[1] === "invitations" && path.length === 3)) return Permission.MANAGE_EMPLOYEES;
    if (path[0] === "leave-requests" && path.length === 2) return Permission.LEAVE_APPLY;
    if (path[0] === "attendance" && path[1] === "correction" && path.length === 3) return Permission.ATTENDANCE_VIEW_OWN;
    if (path[0] === "reports" && path[1] === "projects" && path.length === 3) return Permission.REPORTS_VIEW_OWN;
    if (path[0] === "projects" && ((path.length === 2 && path[1] !== "meetings") || (path[1] === "meetings" && path.length === 3))) {
      return Permission.PROJECTS_MANAGE;
    }
    if (route === "company-settings/logo") return Permission.COMPANY_SETTINGS_MANAGE;
    if (path[0] === "remote-config" && path[1] === "parameters" && path.length === 3) return Permission.COMPANY_SETTINGS_MANAGE;
  }
  return null;
}

function ownsLeaveRequest(value: unknown, employee: Employee): boolean {
  if (!isBackendObject(value)) return false;
  const owner = value["employeeId"];
  if (typeof owner === "string") return owner === employee.uid;
  if (!isBackendObject(owner)) return false;
  return owner["uid"] === employee.uid || (typeof owner["email"] === "string" && owner["email"].toLowerCase() === employee.email.toLowerCase());
}

function filterOwnLeaveRequests(payload: unknown, employee: Employee): unknown {
  if (Array.isArray(payload)) return payload.filter((item) => ownsLeaveRequest(item, employee));
  if (!isBackendObject(payload)) return [];
  for (const key of ["requests", "items", "data"]) {
    if (Array.isArray(payload[key])) {
      return { ...payload, [key]: payload[key].filter((item) => ownsLeaveRequest(item, employee)) };
    }
  }
  return [];
}

function containsAttendanceOwnerOverride(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(containsAttendanceOwnerOverride);
  if (!isBackendObject(value)) return false;
  return Object.entries(value).some(([key, nestedValue]) =>
    ["employee", "employeeid", "employeeuid", "userid", "uid"].includes(key.toLowerCase()) || containsAttendanceOwnerOverride(nestedValue),
  );
}

async function proxy(request: Request, context: BackendRouteContext) {
  const { path } = await context.params;
  const route = path.join("/");
  const method = request.method.toUpperCase();
  const isEmployeeProfileRoute = path[0] === "employees" && path.length === 2;
  const isEmployeeActionRoute =
    path[0] === "employees" &&
    path.length === 3 &&
    (path[2] === "profile-photo" || path[2] === "designation");
  const isImpersonationRoute = path[0] === "auth" && path[1] === "impersonate" && path.length === 3;
  const isInvitationVerifyRoute = path[0] === "auth" && path[1] === "invitations" && path[2] === "verify" && path.length === 4;
  const isResetVerifyRoute = path[0] === "auth" && path[1] === "reset-password" && path[2] === "verify" && path.length === 4;
  const isInvitationResendRoute = path[0] === "auth" && path[1] === "invitations" && path.length === 4 && path[3] === "resend";
  const isInvitationDeleteRoute = path[0] === "auth" && path[1] === "invitations" && path.length === 3 && !["accept", "verify"].includes(path[2] ?? "");
  const isRoleAssignmentRoute = path[0] === "auth" && path[1] === "users" && path.length === 4 && path[3] === "roles";
  const isEmployeeDeactivationRoute = path[0] === "employees" && path.length === 2;
  const isLeaveItemRoute = path[0] === "leave-requests" && path.length === 2 && path[1] !== "policies" && path[1] !== "balances" && path[1] !== "sandwich-policy";
  const isLeavePolicyUpdateRoute = path[0] === "leave-requests" && path[1] === "policies" && path.length === 3;
  const isLeaveBalanceAdjustRoute = path[0] === "leave-requests" && path[1] === "balances" && path[2] === "employees" && path.length === 4;
  const isLeaveReviewRoute = path[0] === "leave-requests" && path.length === 3 && path[2] === "review";
  const isReportEmployeeRoute = path[0] === "reports" && path[1] === "employees" && path.length === 3;
  const isReportProjectItemRoute = path[0] === "reports" && path[1] === "projects" && path.length === 3;
  const isProjectItemRoute = path[0] === "projects" && path.length === 2 && path[1] !== "meetings";
  const isProjectMeetingItemRoute = path[0] === "projects" && path[1] === "meetings" && path.length === 3;
  const isCorrectionReviewRoute = path[0] === "attendance" && path[1] === "correction" && path.length === 4 && path[3] === "review";
  const isCorrectionItemRoute = path[0] === "attendance" && path[1] === "correction" && path.length === 3 && path[2] !== "mine";
  const isShiftItemRoute = path[0] === "shifts" && path.length === 2;
  const isShiftAssignRoute = path[0] === "shifts" && path.length === 4 && path[2] === "employees";
  const isShiftUnassignRoute = path[0] === "shifts" && path.length === 4 && path[1] === "employees" && path[3] === "assignment";
  const isRemoteConfigParamItemRoute = path[0] === "remote-config" && path[1] === "parameters" && path.length === 3;
  const isRemoteConfigRollbackRoute = path[0] === "remote-config" && path[1] === "rollback" && path.length === 3;
  const allowedMethod =
    (route === "auth/login" || route === "auth/signup" || route === "auth/invitations" || route === "auth/invitations/accept" || route === "auth/change-password" || route === "auth/forgot-password" || route === "auth/reset-password") && method === "POST" ||
    (route === "auth/me" || route === "auth/employees" || route === "auth/invitations" || isInvitationVerifyRoute || isResetVerifyRoute || route === "employees" || route === "attendance" || route === "attendance/today" || route === "attendance/mine" || route === "attendance/correction" || route === "attendance/correction/mine" || route === "leave-requests" || route === "leave-requests/policies" || route === "leave-requests/sandwich-policy" || route === "leave-requests/balances" || route === "leave-requests/balances/team" || route === "reports/overview" || route === "reports/compare" || route === "reports/projects" || route === "projects" || route === "projects/meetings" || route === "company-settings" || route === "company-settings/brand" || route === "remote-config" || route === "remote-config/public" || route === "remote-config/client" || isReportEmployeeRoute) && method === "GET" ||
    route === "shifts" && method === "GET" ||
    route === "employees" && method === "POST" ||
    route === "shifts" && method === "POST" ||
    (route === "attendance/clock-in" || route === "attendance/clock-out" || route === "attendance/break/start" || route === "attendance/break/end" || route === "attendance/correction" || route === "leave-requests" || route === "reports/projects" || route === "projects" || route === "projects/meetings" || route === "remote-config/parameters" || route === "remote-config/publish") && method === "POST" ||
    (isInvitationResendRoute || isRemoteConfigRollbackRoute) && method === "POST" ||
    isCorrectionReviewRoute && method === "PATCH" ||
    (isEmployeeProfileRoute || isEmployeeActionRoute) && method === "PATCH" ||
    isShiftItemRoute && method === "PATCH" ||
    isLeaveItemRoute && method === "PATCH" ||
    (isReportProjectItemRoute || isProjectItemRoute || isProjectMeetingItemRoute || isRemoteConfigParamItemRoute) && method === "PATCH" ||
    (route === "company-settings" || route === "company-settings/logo") && method === "PATCH" ||
    (isRoleAssignmentRoute || isLeaveReviewRoute || isLeavePolicyUpdateRoute || isLeaveBalanceAdjustRoute || isShiftAssignRoute || route === "company-settings" || route === "leave-requests/sandwich-policy") && method === "PUT" ||
    (isEmployeeDeactivationRoute || isInvitationDeleteRoute || isLeaveItemRoute || isReportProjectItemRoute || isProjectItemRoute || isProjectMeetingItemRoute || isShiftUnassignRoute || isCorrectionItemRoute || isRemoteConfigParamItemRoute || route === "company-settings/logo") && method === "DELETE" ||
    isShiftItemRoute && method === "DELETE" ||
    isImpersonationRoute && method === "POST";

  if ((!allowedRoutes.has(route) && !isEmployeeProfileRoute && !isEmployeeActionRoute && !isImpersonationRoute && !isInvitationVerifyRoute && !isResetVerifyRoute && !isInvitationResendRoute && !isInvitationDeleteRoute && !isRoleAssignmentRoute && !isCorrectionReviewRoute && !isCorrectionItemRoute && !isEmployeeDeactivationRoute && !isLeaveItemRoute && !isLeavePolicyUpdateRoute && !isLeaveBalanceAdjustRoute && !isLeaveReviewRoute && !isReportEmployeeRoute && !isReportProjectItemRoute && !isProjectItemRoute && !isProjectMeetingItemRoute && !isShiftItemRoute && !isShiftAssignRoute && !isShiftUnassignRoute && !isRemoteConfigParamItemRoute && !isRemoteConfigRollbackRoute) || !allowedMethod) {
    return Response.json({ message: "API route not found" }, { status: 404 });
  }

  const backendBase = (process.env["BACKEND_API_URL"] || "http://localhost:3001/api").replace(/\/$/, "");
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const headers = new Headers({ Accept: "application/json" });
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const isPublicRoute =
    (method === "POST" &&
      [
        "auth/login",
        "auth/signup",
        "auth/invitations/accept",
        "auth/forgot-password",
        "auth/reset-password",
      ].includes(route)) ||
    (method === "GET" && (isInvitationVerifyRoute || isResetVerifyRoute || route === "remote-config/public"));
  let employee: Employee | null = null;
  if (!isPublicRoute && route !== "auth/me") {
    if (!token) return Response.json({ message: "Authentication required." }, { status: 401 });
    try {
      const identityResponse = await fetch(`${backendBase}/auth/me`, {
        headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const identityPayload: unknown = await identityResponse.json().catch(() => null);
      employee = identityResponse.ok ? parseEmployee(identityPayload) : null;
    } catch {
      return Response.json({ message: "Unable to verify the current session." }, { status: 502 });
    }
    if (!employee) return Response.json({ message: "Authentication required." }, { status: 401 });

    const permission = requiredPermission(path, method);
    if (permission && !hasPermission(employee.roles, permission)) {
      return Response.json({ message: "You do not have permission to perform this action." }, { status: 403 });
    }
    if (employee.impersonatedBy && method !== "GET") {
      return Response.json({ message: "An impersonated session is read-only." }, { status: 403 });
    }
    if (path[0] === "auth" && path[1] === "users" && path.at(-1) === "roles" && !hasPermission(employee.roles, Permission.MANAGE_ADMINS)) {
      return Response.json({ message: "You do not have permission to manage administrator roles." }, { status: 403 });
    }

    const isEmployeeProfileRoute = path[0] === "employees" && path.length === 2;
    const isEmployeePhotoRoute = path[0] === "employees" && path.length === 3 && path[2] === "profile-photo";
    if ((isEmployeeProfileRoute || isEmployeePhotoRoute) && path[1] !== employee.uid && !hasPermission(employee.roles, Permission.MANAGE_EMPLOYEES)) {
      return Response.json({ message: "You may only update your own employee profile." }, { status: 403 });
    }
    if (isReportEmployeeRoute && path[2] !== employee.uid && !hasPermission(employee.roles, Permission.REPORTS_VIEW_ALL)) {
      return Response.json({ message: "You may only view your own employee report." }, { status: 403 });
    }
    if ((method === "DELETE" || method === "PATCH") && isLeaveItemRoute && !hasPermission(employee.roles, Permission.LEAVE_MANAGE)) {
      const currentEmployee = employee;
      try {
        const ownRequestsResponse = await fetch(`${backendBase}/leave-requests`, {
          headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const ownRequests: unknown = await ownRequestsResponse.json().catch(() => null);
        const requests = Array.isArray(ownRequests)
          ? ownRequests
          : isBackendObject(ownRequests) && Array.isArray(ownRequests["data"])
            ? ownRequests["data"]
            : [];
        const ownsTarget = requests.some((item) => isBackendObject(item) && item["_id"] === path[1] && ownsLeaveRequest(item, currentEmployee));
        if (!ownRequestsResponse.ok || !ownsTarget) {
          return Response.json({ message: "Leave request not found." }, { status: 404 });
        }
      } catch {
        return Response.json({ message: "Unable to verify leave request ownership." }, { status: 502 });
      }
    }
  }

  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);
  let requestBody: ArrayBuffer | undefined;
  if (method === "POST" || method === "PATCH" || method === "PUT") {
    requestBody = await request.arrayBuffer();
    if (route === "attendance/correction" && method === "POST" && employee) {
      try {
        const submitted: unknown = JSON.parse(new TextDecoder().decode(requestBody));
        if (containsAttendanceOwnerOverride(submitted)) {
          return Response.json({ message: "Attendance corrections must be submitted for the authenticated employee." }, { status: 400 });
        }
      } catch {
        // Preserve malformed JSON handling at the backend for consistency.
      }
    }
    if ((route === "auth/invitations" && method === "POST") || (isRoleAssignmentRoute && method === "PUT")) {
      try {
        const submitted: unknown = JSON.parse(new TextDecoder().decode(requestBody));
        if (isBackendObject(submitted) && Array.isArray(submitted["roles"])) {
          if (submitted["roles"].includes("superadmin")) {
            return Response.json(
              { message: "The superadmin role cannot be assigned or updated." },
              { status: 403 },
            );
          }
          if (
            route === "auth/invitations" &&
            employee &&
            !hasPermission(employee.roles, Permission.MANAGE_ROLES) &&
            submitted["roles"].some((role) => role !== "employee")
          ) {
            return Response.json(
              { message: "Only a superadmin can assign elevated roles on an invitation." },
              { status: 403 },
            );
          }
        }
      } catch {
        // Preserve malformed JSON handling at the backend.
      }
    }
  }

  try {
    // The proxy intentionally does not forward arbitrary query parameters: only validated date/year filters are forwarded on balance and report routes.
    const requestUrl = new URL(request.url);
    const yearParam = requestUrl.searchParams.get("year");
    const monthParam = requestUrl.searchParams.get("month");
    const uidsParam = requestUrl.searchParams.get("uids");
    const uidParam = requestUrl.searchParams.get("uid");
    const categoryParam = requestUrl.searchParams.get("category");
    const roleParam = requestUrl.searchParams.get("role");
    const queryParts = new URLSearchParams();
    if (
      (route === "leave-requests/balances" ||
        route === "leave-requests/balances/team" ||
        route === "reports/overview" ||
        route === "reports/compare" ||
        isReportEmployeeRoute) &&
      yearParam &&
      /^\d{4}$/.test(yearParam)
    ) {
      queryParts.set("year", yearParam);
    }
    if (
      (route === "reports/overview" || route === "reports/compare" || isReportEmployeeRoute) &&
      monthParam &&
      /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam)
    ) {
      queryParts.set("month", monthParam);
    }
    if (route === "reports/compare" && uidsParam && /^[a-zA-Z0-9,_-]+$/.test(uidsParam)) {
      queryParts.set("uids", uidsParam);
    }
    if (route === "reports/projects" && uidParam && /^[a-zA-Z0-9_-]+$/.test(uidParam)) {
      queryParts.set("uid", uidParam);
    }
    if (route === "projects" && (categoryParam === "assigned" || categoryParam === "upcoming")) {
      queryParts.set("category", categoryParam);
    }
    if (route === "remote-config/client" && (roleParam === "employee" || roleParam === "admin" || roleParam === "superadmin")) {
      queryParts.set("role", roleParam);
    }
    const queryString = queryParts.toString();
    const forwardQuery = queryString ? `?${queryString}` : "";
    const backendResponse = await fetch(`${backendBase}/${path.map(encodeURIComponent).join("/")}${forwardQuery}`, {
      method,
      headers,
      ...(requestBody ? { body: requestBody } : {}),
      cache: "no-store",
    });
    let payload: unknown = await backendResponse.json().catch(() => null);
    if (backendResponse.ok && method === "GET" && route === "leave-requests" && employee && !hasPermission(employee.roles, Permission.LEAVE_MANAGE)) {
      payload = filterOwnLeaveRequests(payload, employee);
    }
    let responsePayload: unknown = payload;

    if (isBackendObject(payload)) responsePayload = { ...payload };

    if (backendResponse.ok && isBackendAuthPayload(payload)) {
      const { accessToken, expiresIn } = payload;
      if (isImpersonationRoute && token) {
        cookieStore.set(SUPERADMIN_SESSION_COOKIE, token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: 3600,
        });
      }
      if (isBackendObject(responsePayload)) {
        const sanitizedPayload = { ...responsePayload };
        delete sanitizedPayload["accessToken"];
        delete sanitizedPayload["tokenType"];
        responsePayload = sanitizedPayload;
      }
      cookieStore.set(SESSION_COOKIE, accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: Math.min(Math.max(expiresIn || 3600, 60), 3600),
      });
    }

    if (backendResponse.status === 401 && route === "auth/me") {
      cookieStore.delete(SESSION_COOKIE);
    }

    return Response.json(responsePayload ?? {}, { status: backendResponse.status });
  } catch {
    return Response.json(
      { message: "Unable to reach the HRMS API. Check that the NestJS server is running." },
      { status: 502 },
    );
  }
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;