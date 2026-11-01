import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"
});

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function setAuthToken(token) {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
}

// If the token expires (or the user is removed) the API answers 401.
// Sign the user out instead of leaving a page full of errors.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || "";
    if (error.response?.status === 401 && !url.includes("/auth/login")) {
      unauthorizedHandler?.();
    }
    return Promise.reject(error);
  }
);

export function errorMessage(error, fallback) {
  if (error.response?.data?.message) return error.response.data.message;
  if (error.request && !error.response) {
    return "Cannot reach the server. Check that the API is running.";
  }
  return fallback;
}

export default api;
