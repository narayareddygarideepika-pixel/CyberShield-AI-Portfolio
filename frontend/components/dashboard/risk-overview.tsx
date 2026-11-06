"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartNoAxesColumn, ShieldAlert } from "lucide-react";

import { RiskDistribution } from "@/lib/dashboard";
import { EmptyState } from "@/components/dashboard/empty-state";

export function RiskOverview({ distribution }: { distribution: RiskDistribution }) {
  const data = [
    { level: "Low", count: distribution.low, fill: "#49c7dc" },
    { level: "Medium", count: distribution.medium, fill: "#8296f1" },
    { level: "High", count: distribution.high, fill: "#d9a56a" },
    { level: "Critical", count: distribution.critical, fill: "#d66e7f" },
  ];
  const hasData = data.some((item) => item.count > 0);

  return (
    <section className="glass-panel chart-panel" aria-labelledby="risk-heading">
      <div className="panel-heading"><div><p className="eyebrow">RISK DISTRIBUTION</p><h2 id="risk-heading">Security risk overview</h2></div><ChartNoAxesColumn size={18} aria-hidden="true" /></div>
      {hasData ? (
        <div className="chart-frame" role="img" aria-label="Risk distribution across your recorded checks">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 10, right: 6, left: -22, bottom: 0 }}>
              <CartesianGrid stroke="rgba(148, 177, 205, .11)" vertical={false} />
              <XAxis dataKey="level" axisLine={false} tickLine={false} tick={{ fill: "#94a9bd", fontSize: 11 }} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#72889f", fontSize: 10 }} />
              <Tooltip cursor={{ fill: "rgba(112, 182, 214, .07)" }} contentStyle={{ background: "#101d2d", border: "1px solid rgba(112,182,214,.24)", borderRadius: 8, color: "#e7f1f8" }} />
              <Bar dataKey="count" name="Checks" radius={[4, 4, 0, 0]} maxBarSize={44}>
                {data.map((item) => <Cell key={item.level} fill={item.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <EmptyState icon={ShieldAlert} title="No security activity yet" description="Run your first check to start building your risk profile." href="/job-offer-scanner" action="Start a check" />
      )}
      {hasData && <div className="risk-legend">{data.map((item) => <span key={item.level}><i style={{ background: item.fill }} />{item.level}<b>{item.count}</b></span>)}</div>}
    </section>
  );
}