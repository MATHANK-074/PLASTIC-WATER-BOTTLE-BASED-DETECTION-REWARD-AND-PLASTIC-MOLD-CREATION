import { Cpu } from "lucide-react";
import EmptyState from "../common/EmptyState";
import StatusBadge from "../common/StatusBadge";

export default function MachineStatusCard({ machines, loading }) {
  const counts = machines.reduce(
    (acc, item) => {
      acc[item.status] = (acc[item.status] || 0) + 1;
      return acc;
    },
    { Online: 0, Offline: 0, Maintenance: 0 }
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Machine Monitoring
          </h2>
          <p className="text-xs text-slate-500">
            Connected kiosk status
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
            Online: {counts.Online}
          </span>
          <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-semibold text-amber-700">
            Maintenance: {counts.Maintenance}
          </span>
          <span className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">
            Offline: {counts.Offline}
          </span>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : machines.length === 0 ? (
        <EmptyState
          title="No machines registered"
          description="Registered vending machines will appear here once connected."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {machines.map((machine) => (
            <div
              key={machine.machine_id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600">
                  <Cpu className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-900">
                    {machine.machine_id} — {machine.location || machine.name}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {machine.maintenance_status} &bull;{" "}
                    {machine.last_reported_at
                      ? new Date(machine.last_reported_at).toLocaleString()
                      : "No activity"}
                  </p>
                </div>
              </div>
              <StatusBadge status={machine.status} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
