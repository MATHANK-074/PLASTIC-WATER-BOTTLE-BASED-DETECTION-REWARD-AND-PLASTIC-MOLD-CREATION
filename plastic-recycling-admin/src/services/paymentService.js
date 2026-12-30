import { apiRequest, setAdminToken } from "./api";

export function fetchPayments({
  page = 1,
  limit = 20,
  search = "",
  status = "",
} = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    search,
    status,
  });
  return apiRequest(`/api/payments?${params.toString()}`);
}

export function fetchPaymentById(paymentId) {
  return apiRequest(`/api/payments/${encodeURIComponent(paymentId)}`);
}

export async function loginAdminForPayments(email, password) {
  const data = await apiRequest("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  setAdminToken(data.access_token);
  return data;
}

export function fetchPaymentDetails(paymentId) {
  return apiRequest(
    `/api/payments/${encodeURIComponent(paymentId)}/details`,
    { requireAuth: true }
  );
}

export function markPaymentProcessing(paymentId) {
  return apiRequest(
    `/api/payments/${encodeURIComponent(paymentId)}/process`,
    { method: "POST", requireAuth: true }
  );
}

export function initiatePaymentPayout(paymentId, idempotencyKey) {
  return apiRequest(
    `/api/payments/${encodeURIComponent(paymentId)}/payout`,
    {
      method: "POST",
      requireAuth: true,
      body: JSON.stringify({ idempotency_key: idempotencyKey }),
    }
  );
}

export function completeManualPayment(paymentId, utrReference = "") {
  return apiRequest(
    `/api/payments/${encodeURIComponent(paymentId)}/manual-complete`,
    {
      method: "POST",
      body: JSON.stringify({ utr_reference: utrReference }),
    }
  );
}

export function failManualPayment(paymentId, failureReason = "") {
  return apiRequest(
    `/api/payments/${encodeURIComponent(paymentId)}/manual-fail`,
    {
      method: "POST",
      body: JSON.stringify({ failure_reason: failureReason }),
    }
  );
}
