import axios from 'axios';
import { getAuthItem, removeAuthItem, setAuthItem } from './authStorage';

export const API_ORIGIN = import.meta.env.VITE_API_BASE_URL;

// Đổi đường dẫn file tải lên (/uploads/...) thành URL đầy đủ
export const assetUrl = (path) => (!path ? null : /^(https?:|data:|blob:)/.test(path) ? path : `${API_ORIGIN}${path}`);

const api = axios.create({
  baseURL: `${API_ORIGIN}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor đính kèm Token vào Header của mọi request
api.interceptors.request.use(
  (config) => {
    const token = getAuthItem('accessToken');
    if (token) {
      config.headers.Authorization = 'Bearer ' + token;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor xử lý lỗi tự động refresh token khi gặp lỗi 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    const url = originalRequest?.url || '';
    const isAuthEndpoint = /\/auth\/(login|register|refresh|forgot-password|reset-password)/i.test(url);

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;

      try {
        const refreshToken = getAuthItem('refreshToken');
        if (!refreshToken) {
          throw new Error('No refresh token available');
        }

        const response = await axios.post(`${API_ORIGIN}/api/auth/refresh`, {
          refreshToken,
        });

        const { accessToken, refreshToken: newRefreshToken } = response.data;

        setAuthItem('accessToken', accessToken);
        setAuthItem('refreshToken', newRefreshToken);

        originalRequest.headers.Authorization = 'Bearer ' + accessToken;
        return api(originalRequest);
      } catch (refreshError) {
        removeAuthItem('accessToken');
        removeAuthItem('refreshToken');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default api;