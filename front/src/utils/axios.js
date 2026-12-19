import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

const api = axios.create({
  baseURL,
  withCredentials: false,
  headers: {
    'Content-Type': 'application/json',
  },
});

const AUTH_SKIP_REFRESH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh-token',
  '/auth/forgot-password',
  '/auth/reset-password',
];

let refreshPromise = null;

const refreshAccessTokenOnce = async () => {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const refreshToken = localStorage.getItem('waymark_refresh_token');
      if (!refreshToken) {
        throw new Error('No refresh token available');
      }
      const res = await axios.post(
        `${baseURL}/auth/refresh-token`,
        { refreshToken },
        { headers: { 'Content-Type': 'application/json' } }
      );
      const { accessToken, refreshToken: nextRefreshToken } = res.data?.data || {};
      if (!accessToken) {
        throw new Error('Failed to refresh access token');
      }
      localStorage.setItem('waymark_access_token', accessToken);
      if (nextRefreshToken) {
        localStorage.setItem('waymark_refresh_token', nextRefreshToken);
      }
      return accessToken;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('waymark_access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const requestUrl = String(originalRequest?.url || '');
    const shouldSkipRefresh = AUTH_SKIP_REFRESH_PATHS.some((p) => requestUrl.includes(p));

    if (status === 401 && originalRequest && !originalRequest._retry && !shouldSkipRefresh) {
      originalRequest._retry = true;
      try {
        const newAccessToken = await refreshAccessTokenOnce();
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        localStorage.removeItem('waymark_access_token');
        localStorage.removeItem('waymark_refresh_token');
        localStorage.removeItem('waymark_user');
        if (typeof window !== 'undefined' && !['/login', '/register'].includes(window.location.pathname)) {
          window.location.assign('/login');
        }
        return Promise.reject(new Error('Session expired. Please sign in again.'));
      }
    }

    const message = error.response?.data?.message || error.message || 'An unexpected error occurred';
    return Promise.reject(new Error(message));
  }
);

export default api;
