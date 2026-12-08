import { apiClient } from "../apiClient";
import { ENDPOINTS } from "../apiEndpoints";

const E = ENDPOINTS.auth;

export const authApi = {
  session: () => apiClient.get(E.session),
  login: (credentials) => apiClient.post(E.login, credentials),
  logout: () => apiClient.post(E.logout),
  logoutEverywhere: (username) => apiClient.post(E.logoutEverywhere, { username }),
};
