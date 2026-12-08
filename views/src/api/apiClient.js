// apiClient.js
import axiosInstance, { API_BASE_URL } from "./axiosInstance";
import { cleanParams } from "@/utils/formatters";

const body = (response) => response.data;

export const apiClient = {
  get: (url, params, config) => axiosInstance.get(url, { ...config, params: params && cleanParams(params) }).then(body),
  post: (url, data, config) => axiosInstance.post(url, data, config).then(body),
  put: (url, data, config) => axiosInstance.put(url, data, config).then(body),
  patch: (url, data, config) => axiosInstance.patch(url, data, config).then(body),
  delete: (url, config) => axiosInstance.delete(url, config).then(body),
};

// URL for plain browser downloads (Excel export, file download)
export function downloadUrl(path, params = {}) {
  const query = new URLSearchParams(cleanParams(params)).toString();
  return `${API_BASE_URL}${path}${query ? `?${query}` : ""}`;
}
