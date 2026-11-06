import "server-only";

import { API_BASE_URL } from "@/lib/auth-session";
import { DashboardSummary, DashboardUser } from "@/lib/dashboard";
import { DEFAULT_ACCOUNT_PREFERENCES } from "@/lib/preferences";

type DashboardLoadResult =
  | { status: "ok"; user: DashboardUser; summary: DashboardSummary }
  | { status: "unauthorized" }
  | { status: "error" };

export type UserLoadResult =
  | { status: "ok"; user: DashboardUser }
  | { status: "unauthorized" }
  | { status: "error" };

export async function loadCurrentUser(token: string): Promise<UserLoadResult> {
  try {
    const headers = { Authorization: `Bearer ${token}` };
    const [userResponse, preferencesResponse] = await Promise.all([
      fetch(`${API_BASE_URL}/api/auth/me`, { headers, cache: "no-store" }),
      fetch(`${API_BASE_URL}/api/settings/preferences`, { headers, cache: "no-store" }),
    ]);
    if (userResponse.status === 401 || preferencesResponse.status === 401) return { status: "unauthorized" };
    if (!userResponse.ok || !preferencesResponse.ok) return { status: "error" };
    const [user, preferences] = await Promise.all([userResponse.json(), preferencesResponse.json()]);
    return { status: "ok", user: { ...(user as DashboardUser), preferences: { ...DEFAULT_ACCOUNT_PREFERENCES, ...preferences } } };
  } catch {
    return { status: "error" };
  }
}

export async function loadDashboard(token: string): Promise<DashboardLoadResult> {
  try {
    const headers = { Authorization: `Bearer ${token}` };
    const [userResponse, dashboardResponse, preferencesResponse] = await Promise.all([
      fetch(`${API_BASE_URL}/api/auth/me`, { headers, cache: "no-store" }),
      fetch(`${API_BASE_URL}/api/dashboard`, { headers, cache: "no-store" }),
      fetch(`${API_BASE_URL}/api/settings/preferences`, { headers, cache: "no-store" }),
    ]);

    if (userResponse.status === 401 || dashboardResponse.status === 401 || preferencesResponse.status === 401) {
      return { status: "unauthorized" };
    }
    if (!userResponse.ok || !dashboardResponse.ok || !preferencesResponse.ok) return { status: "error" };

    const [user, summary, preferences] = (await Promise.all([
      userResponse.json(),
      dashboardResponse.json(),
      preferencesResponse.json(),
    ])) as [DashboardUser, DashboardSummary, typeof DEFAULT_ACCOUNT_PREFERENCES];
    return { status: "ok", user: { ...user, preferences: { ...DEFAULT_ACCOUNT_PREFERENCES, ...preferences } }, summary };
  } catch {
    return { status: "error" };
  }
}