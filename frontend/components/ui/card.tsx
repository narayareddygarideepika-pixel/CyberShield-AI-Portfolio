import * as React from "react";

export function Card({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-2xl border border-cyan-500/20 bg-slate-900/70 p-5 shadow-[0_0_20px_rgba(34,211,238,0.08)] ${className}`}
    >
      {children}
    </div>
  );
}
