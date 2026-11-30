import axios from 'axios';

export const TOKEN_KEY = 'pk_token';
export const AUTH_LOGOUT_EVENT = 'auth:logout';

const axiosClient = axios.create({
  // Same-origin "/api" in production builds (frontend served by Express/nginx);
  // override with VITE_API_URL when the API lives on another domain.
  baseURL: import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api'),
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// Attach JWT Bearer token to every request.
axiosClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// A 401 on an authenticated request means the session is dead (expired,
// password changed, user deleted): clear it and let AuthContext react.
axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const hadToken = Boolean(error.config?.headers?.Authorization);
    if (error.response?.status === 401 && hadToken) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event(AUTH_LOGOUT_EVENT));
    }
    return Promise.reject(error);
  }
);

/** Human-readable message from any API/network error. */
export const getErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.code === 'ECONNABORTED') return 'The server took too long to respond.';
  if (error?.request && !error.response) return 'Cannot reach the server. Is the backend running?';
  return fallback;
};

/** { field: message } map from a 422 validation response. */
export const getFieldErrors = (error) =>
  (error?.response?.data?.errors || []).reduce((acc, e) => {
    if (e.field) acc[e.field] = e.message;
    return acc;
  }, {});

export default axiosClient;
