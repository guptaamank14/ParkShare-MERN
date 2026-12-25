import axios from "axios";
import toast from "react-hot-toast";

const TOKEN_KEY = "parkshare.session";

export const readSession = () => {
  try {
    return JSON.parse(sessionStorage.getItem(TOKEN_KEY) || "null");
  } catch {
    sessionStorage.removeItem(TOKEN_KEY);
    return null;
  }
};

export const persistSession = (session) => {
  if (session) sessionStorage.setItem(TOKEN_KEY, JSON.stringify(session));
  else sessionStorage.removeItem(TOKEN_KEY);
};

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: { "Content-Type": "application/json" },
});

let onUnauthorized;
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

api.interceptors.request.use((config) => {
  const session = readSession();
  if (session?.token) config.headers.Authorization = `Bearer ${session.token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url ?? "";
    if (
      error.response?.status === 401 &&
      !requestUrl.endsWith("/auth/login") &&
      !requestUrl.endsWith("/auth/register")
    ) {
      onUnauthorized?.();
    }
    return Promise.reject(error);
  },
);

export const getApiMessage = (error, fallback = "Something went wrong. Please try again.") => {
  const data = error?.response?.data;
  if (Array.isArray(data?.errors) && data.errors.length) {
    return data.errors.map((item) => item.message).filter(Boolean).join(" ");
  }
  if (data?.message) return data.message;
  if (!error?.response) return "Unable to reach ParkShare. Check your connection.";
  if (error.response.status === 429) return "Too many attempts. Please wait a little and try again.";
  return fallback;
};

export const notifyApiError = (error, fallback) =>
  toast.error(getApiMessage(error, fallback));
