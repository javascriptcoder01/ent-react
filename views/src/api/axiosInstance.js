// axiosInstance.js
import axios from "axios";
import { attachRequestInterceptor } from "./interceptors/requestInterceptor";
import { attachResponseInterceptor } from "./interceptors/responseInterceptor";

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // the JWT lives in an httpOnly cookie
  timeout: 60000,
});

attachRequestInterceptor(axiosInstance);
attachResponseInterceptor(axiosInstance);

export default axiosInstance;
