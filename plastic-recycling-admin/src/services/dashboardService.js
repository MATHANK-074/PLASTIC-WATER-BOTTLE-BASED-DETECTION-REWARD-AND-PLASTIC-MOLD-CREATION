import { apiRequest } from "./api";

export function fetchDashboardOverview() {
  return apiRequest("/api/dashboard/overview");
}

export function fetchCollectionTrends(period = "daily") {
  return apiRequest(
    `/api/dashboard/collection-trends?period=${encodeURIComponent(period)}`
  );
}

export function fetchMachineAnalytics() {
  return apiRequest("/api/dashboard/machine-analytics");
}

export function fetchRewardAnalytics() {
  return apiRequest("/api/dashboard/reward-analytics");
}

export function fetchNotifications() {
  return apiRequest("/api/notifications");
}

export function markNotificationRead(notificationId) {
  return apiRequest(
    `/api/notifications/${encodeURIComponent(notificationId)}/read`,
    { method: "PATCH" }
  );
}
