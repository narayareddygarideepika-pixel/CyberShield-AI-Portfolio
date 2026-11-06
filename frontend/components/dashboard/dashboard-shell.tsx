"use client";

import { ReactNode, useState } from "react";

import { DashboardUser } from "@/lib/dashboard";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";

export function DashboardShell({ user, children }: { user: DashboardUser; children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className={`dashboard-shell${user.preferences?.compact_mode ? " dashboard-shell--compact" : ""}`}>
      <DashboardSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      {sidebarOpen && (
        <button
          className="sidebar-scrim"
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <div className="dashboard-main">
        <DashboardHeader user={user} onMenuClick={() => setSidebarOpen(true)} />
        {children}
      </div>
    </div>
  );
}