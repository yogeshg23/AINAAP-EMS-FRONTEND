export type BackendRouteContext = {
  params: Promise<{ path: string[] }>;
};

export type BackendAuthPayload = {
  accessToken: string;
  expiresIn?: number;
  tokenType?: string;
};

export type BackendErrorPayload = {
  message?: string | string[];
};

export function isBackendAuthPayload(value: unknown): value is BackendAuthPayload {
  if (!value || typeof value !== "object" || !("accessToken" in value)) return false;
  return typeof value.accessToken === "string" &&
    (!("expiresIn" in value) || typeof value.expiresIn === "number") &&
    (!("tokenType" in value) || typeof value.tokenType === "string");
}

export function isBackendObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
