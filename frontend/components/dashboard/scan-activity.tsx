"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity } from "lucide-react";

import { DashboardScan } from "@/lib/dashboard";
import { EmptyState } from "@/components/dashboard/empty-state";

export function ScanActivity({ scans }: { scans: DashboardScan[] }) {
  const byDay = new Map<string, number>();
  for (const scan of scans) {
    const date = new Date(scan.created_at);
    const key = `${date.getMonth() + 1}/${date.getDate()}`;
    byDay.set(key, (byDay.get(key) || 0) + 1);
  }
  const data = [...byDay.entries()].map(([date, checks]) => ({ date, checks })).reverse();

  return (
    <section className="glass-panel chart-panel activity-panel" aria-labelledby="activity-heading">
      <div className="panel-heading"><div><p className="eyebrow">CHECK HISTORY</p><h2 id="activity-heading">Scan activity</h2></div><Activity size={18} aria-hidden="true" /></div>
      {data.length > 0 ? (
        <div className="chart-frame" role="img" aria-label="Your recent security check activity by day">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 12, right: 8, left: -22, bottom: 0 }}>
              <defs><linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#60cce0" stopOpacity={0.24} /><stop offset="95%" stopColor="#60cce0" stopOpacity={0.01} /></linearGradient></defs>
              <CartesianGrid stroke="rgba(148, 177, 205, .11)" vertical={false} />
              <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: "#94a9bd", fontSize: 10 }} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#72889f", fontSize: 10 }} />
              <Tooltip contentStyle={{ background: "#101d2d", border: "1px solid rgba(112,182,214,.24)", borderRadius: 8, color: "#e7f1f8" }} />
              <Area type="monotone" dataKey="checks" name="Checks" stroke="#60cce0" strokeWidth={2} fill="url(#activityFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <EmptyState icon={Activity} title="No activity to chart" description="Your real check history will appear here when you run a security check." />
      )}
    </section>
  );
}