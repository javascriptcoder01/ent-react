// responseInterceptor.js
import { logger } from "@/utils/logger";

let onSessionExpired = () => { };

// Registered by AppProviders (avoids a store <-> api import cycle)
export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

export function attachResponseInterceptor(instance) {
  instance.interceptors.response.use(
    (response) => response,
    (error) => {
      // Only the auth middleware sends this code; other 401/403s are ordinary errors
      if (error.response?.data?.code === "AUTH_REQUIRED") onSessionExpired();
      else logger.warn("[api]", error.response?.status, error.config?.url);
      return Promise.reject(error);
    },
  );
}
