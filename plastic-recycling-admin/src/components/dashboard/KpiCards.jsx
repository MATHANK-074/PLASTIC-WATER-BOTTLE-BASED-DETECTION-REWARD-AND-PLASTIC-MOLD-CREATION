import {
  Clock,
  Cpu,
  IndianRupee,
  Package,
  Users,
} from "lucide-react";
import {
  formatCurrencyINR,
  formatNumber,
} from "../../utils/formatters";

export default function KpiCards({ overview, loading }) {
  if (loading) {
    return (
      <section className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="h-32 min-w-[240px] flex-1 shrink-0 snap-start animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
          >
            <div className="h-3 w-32 rounded bg-slate-200" />
            <div className="mt-4 h-7 w-24 rounded bg-slate-200" />
          </div>
        ))}
      </section>
    );
  }

  const metrics = [
    {
      id: "users",
      label: "Total Registered Users",
      value: formatNumber(overview?.total_registered_users ?? 0),
      meta: "Registered users",
      icon: Users,
    },
    {
      id: "bottles",
      label: "Total Bottles Collected",
      value: formatNumber(overview?.total_bottles_collected ?? 0),
      meta: "Recorded collections",
      icon: Package,
    },
    {
      id: "rewards",
      label: "Total Rewards Distributed",
      value: formatCurrencyINR(overview?.total_rewards_distributed_inr ?? 0),
      meta: "Completed payouts",
      icon: IndianRupee,
    },
    {
      id: "machines",
      label: "Active Machines",
      value: `${overview?.active_machines ?? 0} / ${
        overview?.total_machines ?? 0
      }`,
      meta: "Online kiosks",
      icon: Cpu,
    },
    {
      id: "pending",
      label: "Pending Payments",
      value: formatCurrencyINR(overview?.pending_payments_inr ?? 0),
      meta: `${overview?.pending_payments_count ?? 0} pending request(s)`,
      icon: Clock,
    },
  ];

  return (
    <section className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory">
      {metrics.map((metric) => {
        const Icon = metric.icon;
        return (
          <div
            key={metric.id}
            className="min-w-[240px] flex-1 shrink-0 snap-start rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {metric.label}
                </p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                  {metric.value}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Icon className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-400">{metric.meta}</p>
          </div>
        );
      })}
    </section>
  );
}
