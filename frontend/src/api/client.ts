import type { ApiErrorPayload } from "../types";

export const TOKEN_STORAGE_KEY = "eventpulse_token";
export const USER_STORAGE_KEY = "eventpulse_user";
export const AUTH_UNAUTHORIZED_EVENT = "auth:unauthorized";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly errors?: Array<{ field: string; message: string }>;

  constructor(
    message: string,
    statusCode: number,
    errors?: Array<{ field: string; message: string }>
  ) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  const headers = new Headers(options.headers);

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const data = (await response.json().catch(() => ({}))) as ApiErrorPayload & T;

  if (!response.ok) {
    if (response.status === 401 && token && !path.startsWith("/auth/")) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT));
    }

    throw new ApiError(
      data.message || "Request failed",
      response.status,
      data.errors
    );
  }

  return data;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.errors && error.errors.length > 0) {
      return error.errors.map((e) => e.message).join(" • ");
    }
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Something went wrong. Please try again.";
}
