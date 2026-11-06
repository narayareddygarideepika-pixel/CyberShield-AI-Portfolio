import { getHealthStatus } from "@/lib/api";

export default async function HealthPage() {
  const data = await getHealthStatus();

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-16 text-slate-100">
      <div className="mx-auto max-w-3xl rounded-2xl border border-cyan-500/30 bg-slate-900/80 p-8 shadow-[0_0_20px_rgba(34,211,238,0.1)] backdrop-blur-sm">
        <p className="text-sm uppercase tracking-[0.25em] text-cyan-300">System health</p>
        <h1 className="mt-3 text-3xl font-semibold text-white">
          Frontend to backend health status
        </h1>

        <div className="mt-8 space-y-3 text-slate-200">
          <p>
            <span className="font-medium text-slate-300">Status:</span>{" "}
            <span className={data.ok ? "text-emerald-400" : "text-red-400"}>
              {data.ok ? "healthy" : "unhealthy"}
            </span>
          </p>
          <p>
            <span className="font-medium text-slate-300">Message:</span> {data.message}
          </p>
          <p>
            <span className="font-medium text-slate-300">Backend URL:</span> {data.backendUrl}
          </p>
        </div>
      </div>
    </main>
  );
}
