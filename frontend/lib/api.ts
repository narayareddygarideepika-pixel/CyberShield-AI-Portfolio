import { getServerApiBaseUrl } from "@/lib/auth-session";

type HealthResponse = {
  ok: boolean;
  message: string;
  backendUrl: string;
};

export async function getHealthStatus(): Promise<HealthResponse> {
  try {
    const API_URL = getServerApiBaseUrl();
    const response = await fetch(`${API_URL}/health`, {
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        ok: false,
        message: "Backend health check failed",
        backendUrl: API_URL,
      };
    }

    const data = await response.json();

    return {
      ok: Boolean(data.ok),
      message: data.message || "Backend is healthy",
      backendUrl: API_URL,
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Unable to reach backend",
      backendUrl: "unconfigured",
    };
  }
}
