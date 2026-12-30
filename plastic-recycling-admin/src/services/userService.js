import { apiRequest } from "./api";

export function fetchUsers({ page = 1, limit = 20, search = "" } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    search,
  });
  return apiRequest(`/api/users?${params.toString()}`);
}

export function fetchUserById(userId) {
  return apiRequest(`/api/users/${encodeURIComponent(userId)}`);
}

export function fetchUserCollections(userId, { page = 1, limit = 20 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  return apiRequest(
    `/api/users/${encodeURIComponent(userId)}/collections?${params.toString()}`
  );
}
