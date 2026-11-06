import { DashboardAlert } from "@/lib/dashboard";

export type AlertFeed = {
  alerts: DashboardAlert[];
  unread_count: number;
};