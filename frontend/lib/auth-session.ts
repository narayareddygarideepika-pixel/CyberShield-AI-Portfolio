import "server-only";

export const AUTH_COOKIE_NAME = "cybershield_access";

export function isProductionEnvironment(): boolean {
  return process.env.NODE_ENV === "production" || process.env.APP_ENV?.trim().toLowerCase() === "production";
}

export function getServerApiBaseUrl(): string {
  const configuredUrl = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL)?.trim();
  if (configuredUrl) {
    if (!isProductionEnvironment()) return configuredUrl.replace(/\/$/, "");

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(configuredUrl);
    } catch {
      throw new Error("Production configuration error: API_URL/NEXT_PUBLIC_API_URL must be an absolute HTTP(S) URL.");
    }
    if (!["http:", "https:"].includes(parsedUrl.protocol) || parsedUrl.username || parsedUrl.password) {
      throw new Error("Production configuration error: API_URL/NEXT_PUBLIC_API_URL must use HTTP(S) without embedded credentials.");
    }
    if (!parsedUrl.hostname) {
      throw new Error("Production configuration error: API_URL/NEXT_PUBLIC_API_URL must include a hostname.");
    }
    if (parsedUrl.search || parsedUrl.hash) {
      throw new Error("Production configuration error: API_URL/NEXT_PUBLIC_API_URL must not include query strings or fragments.");
    }
    return parsedUrl.toString().replace(/\/$/, "");
  }
  if (isProductionEnvironment()) {
    throw new Error("Production configuration error: API_URL or NEXT_PUBLIC_API_URL is required.");
  }
  return "http://localhost:8000";
}

export const API_BASE_URL = getServerApiBaseUrl();

export function getAuthCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: isProductionEnvironment(),
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

export function safeAuthMessage(status: number, registering = false): string {
  if (status === 401) return "Invalid email or password.";
  if (status === 409) return "An account with this email already exists.";
  if (status === 422) return "Check your details and try again.";
  if (status === 503) return "Authentication is temporarily unavailable.";
  return registering ? "Unable to create your account." : "Unable to sign in.";
}