import "server-only";

export const AUTH_COOKIE_NAME = "cybershield_access";
export const API_BASE_URL =
  process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export function safeAuthMessage(status: number, registering = false): string {
  if (status === 401) return "Invalid email or password.";
  if (status === 409) return "An account with this email already exists.";
  if (status === 422) return "Check your details and try again.";
  if (status === 503) return "Authentication is temporarily unavailable.";
  return registering ? "Unable to create your account." : "Unable to sign in.";
}