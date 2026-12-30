import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import MachineStatusCard from "../components/dashboard/MachineStatusCard";
import { fetchMachines } from "../services/machineService";

export default function MachinesPage({ searchQuery = "" }) {
  const [machines, setMachines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadMachines = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchMachines({ search: searchQuery, limit: 50 });
      setMachines(data.items || []);
    } catch (err) {
      setError(err.message || "Failed to load machines.");
    } finally {
      setLoading(false);
    }
  }, [searchQuery]);

  useEffect(() => {
    loadMachines();
  }, [loadMachines]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Machine Monitoring
          </h1>
          <p className="text-sm text-slate-500">
            Live vending machine status and last reported activity from SQLite.
          </p>
        </div>

        <button
          type="button"
          onClick={loadMachines}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadMachines}
            className="rounded-lg bg-rose-600 px-3 py-1.5 text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      )}

      <MachineStatusCard machines={machines} loading={loading} />
    </div>
  );
}
