import { useCallback, useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  History,
  IndianRupee,
  Phone,
  X,
  XCircle,
} from "lucide-react";
import EmptyState from "../components/common/EmptyState";
import StatusBadge from "../components/common/StatusBadge";
import {
  completeManualPayment,
  failManualPayment,
  fetchPaymentDetails,
  fetchPayments,
  markPaymentProcessing,
} from "../services/paymentService";
import { formatCurrencyINR } from "../utils/formatters";

export default function PaymentsPage({ searchQuery = "" }) {
  const [items, setItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedPaymentId, setSelectedPaymentId] = useState(null);
  const [details, setDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [utrInput, setUtrInput] = useState("");
  const [copiedMobile, setCopiedMobile] = useState(false);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchPayments({
        search: searchQuery,
        status: statusFilter === "ALL" ? "" : statusFilter,
      });
      setItems(data.items || []);
    } catch (err) {
      setError(err.message || "Failed to load payment records.");
    } finally {
      setLoading(false);
    }
  }, [searchQuery, statusFilter]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const loadPaymentDetails = useCallback(async (paymentId) => {
    setDetailsLoading(true);
    setDetailsError("");

    try {
      const data = await fetchPaymentDetails(paymentId);
      setDetails(data);
    } catch (err) {
      setDetailsError(err.message || "Failed to load payment details.");
    } finally {
      setDetailsLoading(false);
    }
  }, []);

  function handleOpenDetails(paymentId) {
    setSelectedPaymentId(paymentId);
    setDetails(null);
    setShowHistory(false);
    setUtrInput("");
    setCopiedMobile(false);
    loadPaymentDetails(paymentId);
  }

  function handleCloseDetails() {
    setSelectedPaymentId(null);
    setDetails(null);
    setDetailsError("");
    setUtrInput("");
    setCopiedMobile(false);
  }

  async function handleCopyMobile(mobileNumber) {
    try {
      await navigator.clipboard.writeText(mobileNumber);
      setCopiedMobile(true);
      setTimeout(() => setCopiedMobile(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  async function handleMarkProcessing() {
    if (!details) return;
    setActionLoading(true);
    setDetailsError("");
    try {
      const updated = await markPaymentProcessing(details.payment_id);
      setDetails(updated);
      await loadPayments();
    } catch (err) {
      setDetailsError(err.message || "Unable to update payment status.");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleConfirmManualSent() {
    if (!details) return;
    setActionLoading(true);
    setDetailsError("");
    try {
      const updated = await completeManualPayment(
        details.payment_id,
        utrInput.trim()
      );
      setDetails(updated);
      setUtrInput("");
      await loadPayments();
    } catch (err) {
      setDetailsError(err.message || "Unable to confirm manual payment.");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleMarkFailed() {
    if (!details) return;
    setActionLoading(true);
    setDetailsError("");
    try {
      const updated = await failManualPayment(
        details.payment_id,
        "Marked as failed by admin."
      );
      setDetails(updated);
      await loadPayments();
    } catch (err) {
      setDetailsError(err.message || "Unable to mark payment failed.");
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Payment Transactions
          </h1>
          <p className="text-sm text-slate-500">
            Click Payment to see the user&apos;s full mobile number, send reward
            via your UPI app, and confirm payment.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
          {["ALL", "PENDING", "PROCESSING", "COMPLETED", "FAILED"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === st
                  ? "bg-emerald-50 text-emerald-700"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadPayments}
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
              <div
                key={i}
                className="h-10 animate-pulse rounded-xl bg-slate-100"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="No payment records"
            description="Payment records stored in SQLite will appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Payment ID</th>
                  <th className="px-5 py-3">Transaction ID</th>
                  <th className="px-5 py-3">Mobile</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((p) => (
                  <tr key={p.payment_id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-800">
                      {p.payment_id}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600">
                      {p.transaction_id}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {p.mobile_number || p.masked_mobile}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-semibold text-emerald-700">
                      {formatCurrencyINR(p.amount_inr)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenDetails(p.payment_id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <IndianRupee className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Payment</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payment Details Slide-Over Panel */}
      {selectedPaymentId && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={handleCloseDetails}
          />
          <aside className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Manual UPI Payout Details
                </h2>
                <p className="font-mono text-xs text-slate-500">
                  {selectedPaymentId}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseDetails}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close payment details"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {detailsLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-10 animate-pulse rounded-xl bg-slate-100"
                    />
                  ))}
                </div>
              ) : details ? (
                <div className="space-y-5">
                  {/* Highlighted Mobile Number for Manual UPI App Transfer */}
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                      Pay Reward via UPI App to Mobile Number
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
                          <Phone className="h-4 w-4" />
                        </div>
                        <span className="font-mono text-lg font-bold tracking-wider text-slate-900">
                          {details.mobile_number}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyMobile(details.mobile_number)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                      >
                        {copiedMobile ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="space-y-2.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Payment ID</span>
                        <span className="font-mono font-semibold text-slate-900">
                          {details.payment_id}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Transaction ID</span>
                        <span className="font-mono font-semibold text-slate-900">
                          {details.transaction_id}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">
                          Accepted Bottle Count
                        </span>
                        <span className="font-semibold text-slate-900">
                          {details.accepted_bottle_count}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">
                          Reward Per Bottle
                        </span>
                        <span className="font-semibold text-slate-900">
                          {formatCurrencyINR(details.reward_per_bottle_inr)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">
                          Total Reward Amount
                        </span>
                        <span className="text-sm font-bold text-emerald-700">
                          {formatCurrencyINR(details.total_reward_amount_inr)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Machine ID</span>
                        <span className="font-semibold text-slate-900">
                          {details.machine_id || "—"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">
                          Collection Date &amp; Time
                        </span>
                        <span className="text-slate-800">
                          {details.collected_at
                            ? new Date(details.collected_at).toLocaleString()
                            : "—"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-slate-500">Payment Status</span>
                        <StatusBadge status={details.status} />
                      </div>
                    </div>
                  </div>

                  {detailsError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                      {detailsError}
                    </div>
                  )}

                  {details.status !== "COMPLETED" && (
                    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          UPI Transaction / UTR Reference (Optional)
                        </label>
                        <input
                          type="text"
                          value={utrInput}
                          onChange={(e) => setUtrInput(e.target.value)}
                          placeholder="e.g. UTR4321987654"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={handleConfirmManualSent}
                        disabled={actionLoading}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-45"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          {actionLoading
                            ? "Updating..."
                            : `Confirm Manual Payment Sent (${formatCurrencyINR(
                                details.total_reward_amount_inr
                              )})`}
                        </span>
                      </button>

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={handleMarkProcessing}
                          disabled={
                            actionLoading || details.status === "PROCESSING"
                          }
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45"
                        >
                          <Clock className="h-3.5 w-3.5 text-sky-600" />
                          <span>Mark Processing</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleMarkFailed}
                          disabled={actionLoading || details.status === "FAILED"}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-45"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Mark Failed</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowHistory((prev) => !prev)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <History className="h-4 w-4 text-slate-500" />
                    <span>
                      {showHistory
                        ? "Hide Payment History"
                        : "View Payment History"}
                    </span>
                  </button>

                  {showHistory && (
                    <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Created At</span>
                        <span>
                          {details.created_at
                            ? new Date(details.created_at).toLocaleString()
                            : "—"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Payout Method</span>
                        <span className="font-mono">
                          {details.provider_reference_id || "—"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">
                          UTR / Reference ID
                        </span>
                        <span className="font-mono">
                          {details.provider_transaction_id || "—"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Completed At</span>
                        <span>
                          {details.processed_at
                            ? new Date(details.processed_at).toLocaleString()
                            : "—"}
                        </span>
                      </div>
                      {details.failure_reason && (
                        <div className="rounded-lg bg-rose-50 p-2 text-rose-700">
                          Failure reason: {details.failure_reason}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : detailsError ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {detailsError}
                </div>
              ) : null}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
