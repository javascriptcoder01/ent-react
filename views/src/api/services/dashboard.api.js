// dashboard.api.js
import { apiClient } from "../apiClient";
import { ENDPOINTS } from "../apiEndpoints";

const E = ENDPOINTS.dashboard;

// The dashboards show error.message, so surface the server's message instead of "Request failed with status code 403"
const unwrap = (body) => body.data;
const toError = (error) => {
  throw new Error(error.response?.data?.message || error.response?.data?.msg || error.message || "Dashboard data could not be loaded.");
};

export const dashboardApi = {
  // Company Dashboard (admins only) and My Dashboard (the logged-in user): filters = { period, from?, to? }
  admin: (filters = {}) => apiClient.get(E.adminOverview, filters).then(unwrap).catch(toError),
  user: (filters = {}) => apiClient.get(E.userOverview, filters).then(unwrap).catch(toError),
  // scope "all" -> admin route (every salesperson), anything else -> the user's own data.
  // The server checks the permission again and decides the scope itself.
  revenue: ({ scope, ...filters } = {}) =>
    apiClient
      .get(scope === "all" ? E.adminRevenue : E.userRevenue, filters)
      .then(unwrap)
      .catch(toError),
};
