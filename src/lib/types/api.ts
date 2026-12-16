export type ApiErrorPayload = {
  message?: string | string[];
};

export function isApiErrorPayload(value: unknown): value is ApiErrorPayload {
  if (!value || typeof value !== "object" || !("message" in value)) return false;
  return typeof value.message === "string" ||
    (Array.isArray(value.message) && value.message.every((item) => typeof item === "string"));
}
