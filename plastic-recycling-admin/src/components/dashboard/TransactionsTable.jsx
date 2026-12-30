import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { fetchCollections } from "../../services/collectionService";
import { formatCurrencyINR } from "../../utils/formatters";
import EmptyState from "../common/EmptyState";
import StatusBadge from "../common/StatusBadge";

const STATUS_FILTERS = ["All", "Completed", "Pending", "Failed"];

export default function TransactionsTable({ globalSearch = "" }) {
  const [tableSearch, setTableSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const effectiveQuery = (tableSearch || globalSearch).trim();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    fetchCollections({
      page: 1,
      limit: 20,
      search: effectiveQuery,
      status: statusFilter === "All" ? "" : statusFilter,
    })
      .then((data) => {
        if (!cancelled) {
          setItems(data.items || []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || "Failed to load collection transactions.");
          setItems([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [effectiveQuery, statusFilter]);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Recent Collection Transactions
          </h2>
          <p className="text-xs text-slate-500">
            Recorded collection transactions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="Filter ID, machine, mobile..."
              className="rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            {STATUS_FILTERS.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  statusFilter === status
                    ? "bg-white text-emerald-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : error ? (
        <div className="p-5 text-center text-xs font-medium text-rose-600">
          {error}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="No collection transactions"
          description="No matching records found in the database."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Transaction ID</th>
                <th className="px-5 py-3">User Mobile</th>
                <th className="px-5 py-3">Machine ID</th>
                <th className="px-5 py-3">Bottles</th>
                <th className="px-5 py-3">Reward</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((row) => (
                <tr key={row.collection_id} className="hover:bg-slate-50/80">
                  <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs font-semibold text-slate-800">
                    {row.transaction_id}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-600">
                    {row.mobile_number || row.masked_mobile}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-xs font-medium text-slate-700">
                    {row.machine_id}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-700">
                    {row.bottle_quantity}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-xs font-semibold text-emerald-700">
                    {formatCurrencyINR(row.reward_amount)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500">
                    {row.collected_at
                      ? new Date(row.collected_at).toLocaleString()
                      : "—"}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5">
                    <StatusBadge status={row.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
