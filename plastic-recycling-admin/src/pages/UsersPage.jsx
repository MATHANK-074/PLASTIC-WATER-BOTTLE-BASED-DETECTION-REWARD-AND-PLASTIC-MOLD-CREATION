import { useCallback, useEffect, useState } from "react";
import EmptyState from "../components/common/EmptyState";
import { fetchUsers } from "../services/userService";
import { formatCurrencyINR } from "../utils/formatters";

export default function UsersPage({ searchQuery = "" }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchUsers({ search: searchQuery });
      setItems(data.items || []);
    } catch (err) {
      setError(err.message || "Failed to load users.");
    } finally {
      setLoading(false);
    }
  }, [searchQuery]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Users Management
        </h1>
        <p className="text-sm text-slate-500">
          Registered recyclers stored in SQLite.
        </p>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadUsers}
            className="rounded-lg bg-rose-600 px-3 py-1.5 text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-10 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="No registered users yet"
            description="Users will appear here once sessions are recorded in SQLite."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">User ID</th>
                  <th className="px-5 py-3">Mobile Number</th>
                  <th className="px-5 py-3">Total Bottles</th>
                  <th className="px-5 py-3">Total Rewards</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((u) => (
                  <tr key={u.user_id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-800">
                      {u.user_id}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {u.mobile_number || u.masked_mobile}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700">
                      {u.total_bottles}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-semibold text-emerald-700">
                      {formatCurrencyINR(u.total_rewards_inr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
