// client/lib/api.ts
// Centralised Axios client with cookie-backed refresh-token rotation.

import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("chai_access_token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let failedQueue: { resolve: (v: string) => void; reject: (e: unknown) => void }[] = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach(({ resolve, reject }) => (error ? reject(error) : resolve(token!)));
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (!original) return Promise.reject(error);

    const url = original.url || "";
    const isAuthEntryRequest = [
      "/auth/login", "/auth/register", "/auth/forgot-password",
      "/auth/reset-password", "/auth/verify-email",
    ].some((path) => url.includes(path));

    if (error.response?.status === 401 && !original._retry &&
        !url.includes("/auth/refresh") && !isAuthEntryRequest) {
      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          original.headers.Authorization = `Bearer ${token}`;
          return api(original);
        });
      }

      original._retry = true;
      isRefreshing = true;
      try {
        const { data } = await api.post("/auth/refresh");
        const newToken = data.accessToken;
        if (typeof newToken !== "string" || !newToken) {
          throw new Error("The refresh endpoint did not return an access token.");
        }
        localStorage.setItem("chai_access_token", newToken);
        processQueue(null, newToken);
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      } catch (refreshError) {
        processQueue(refreshError, null);
        localStorage.removeItem("chai_access_token");
        if (typeof window !== "undefined") {
          const loginPath = window.location.pathname.startsWith("/admin")
            ? "/admin/login"
            : "/login";
          if (window.location.pathname !== loginPath) window.location.href = loginPath;
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again."
): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    if (data && typeof data === "object" && "message" in data &&
        typeof data.message === "string" && data.message.trim()) {
      return data.message;
    }
    if (!error.response) {
      return "Could not reach the restaurant. Check your connection and try again.";
    }
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

export default api;
