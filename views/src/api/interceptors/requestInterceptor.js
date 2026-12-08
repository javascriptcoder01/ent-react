// requestInterceptor.js
import { logger } from "@/utils/logger";

export function attachRequestInterceptor(instance) {
  instance.interceptors.request.use((config) => {
    logger.info(`[api] ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  });
}
