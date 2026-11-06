const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type HealthResponse = {
  ok: boolean;
  message: string;
  backendUrl: string;
};

export async function getHealthStatus(): Promise<HealthResponse> {
  try {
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
  } catch {
    return {
      ok: false,
      message: "Unable to reach backend",
      backendUrl: API_URL,
    };
  }
}
