import { apiRequest } from "./api";

export function fetchCollections({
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
  return apiRequest(`/api/collections?${params.toString()}`);
}

export function fetchCollectionById(collectionId) {
  return apiRequest(`/api/collections/${encodeURIComponent(collectionId)}`);
}
