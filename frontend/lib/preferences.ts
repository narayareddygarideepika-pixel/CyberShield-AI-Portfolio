export type AccountPreferences = {
  default_dashboard: "command_center" | "security_center";
  compact_mode: boolean;
  show_dashboard_alerts: boolean;
};

export const DEFAULT_ACCOUNT_PREFERENCES: AccountPreferences = {
  default_dashboard: "command_center",
  compact_mode: false,
  show_dashboard_alerts: true,
};