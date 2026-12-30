import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import CollectionCharts from "../components/dashboard/CollectionCharts";
import KpiCards from "../components/dashboard/KpiCards";
import {
  fetchCollectionTrends,
  fetchDashboardOverview,
  fetchRewardAnalytics,
} from "../services/dashboardService";

export default function DashboardPage() {
  const [period, setPeriod] = useState("daily");
  const [overview, setOverview] = useState(null);
  const [trends, setTrends] = useState([]);
  const [rewardAnalytics, setRewardAnalytics] = useState(null);

  const [loading, setLoading] = useState(true);
  const [trendsLoading, setTrendsLoading] = useState(false);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [ov, tr, ra] = await Promise.all([
        fetchDashboardOverview(),
        fetchCollectionTrends(period),
        fetchRewardAnalytics(),
      ]);
      setOverview(ov);
      setTrends(tr.items || []);
      setRewardAnalytics(ra);
    } catch (err) {
      setError(err.message || "Unable to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handlePeriodChange(nextPeriod) {
    setPeriod(nextPeriod);
    setTrendsLoading(true);
    try {
      const res = await fetchCollectionTrends(nextPeriod);
      setTrends(res.items || []);
    } catch (err) {
      setError(err.message || "Unable to load collection trends.");
    } finally {
      setTrendsLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Dashboard Overview
          </h1>
          <p className="text-sm text-slate-500">
            Real-time recycling analytics, kiosk health, and collection records.
          </p>
        </div>

        <button
          type="button"
          onClick={loadDashboard}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadDashboard}
            className="rounded-lg bg-rose-600 px-3 py-1.5 text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      )}

      <KpiCards overview={overview} loading={loading} />
      <CollectionCharts
        period={period}
        onPeriodChange={handlePeriodChange}
        trends={trends}
        rewardAnalytics={rewardAnalytics}
        loading={loading || trendsLoading}
      />
    </div>
  );
}
