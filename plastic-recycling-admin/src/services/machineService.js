import { apiRequest } from "./api";

export function fetchMachines({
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
  return apiRequest(`/api/machines?${params.toString()}`);
}

export function fetchMachineById(machineId) {
  return apiRequest(`/api/machines/${encodeURIComponent(machineId)}`);
}
