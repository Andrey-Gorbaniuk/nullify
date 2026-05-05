import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

import {
  AdminUserSummary,
  AuthResponse,
  GalleryQuery,
  GalleryResponse,
  PasswordRiskResult,
  ProcessedImage,
  User,
} from '../types';
import {
  clearAuthSession,
  getAccessToken,
  getRefreshToken,
  storeAuthSession,
} from './session';

const api = axios.create({
  baseURL: '',
  headers: {
    'Content-Type': 'application/json',
  },
});

type RetryableRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
};

let refreshPromise: Promise<AuthResponse> | null = null;

const shouldSkipRefresh = (url?: string) => (
  !url ||
  url.includes('/auth/login') ||
  url.includes('/auth/register') ||
  url.includes('/auth/refresh') ||
  url.includes('/auth/logout')
);

const refreshSession = async (): Promise<AuthResponse> => {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    throw new Error('Missing refresh token');
  }

  const response = await axios.post<AuthResponse>('/auth/refresh', {
    refresh_token: refreshToken,
  });
  storeAuthSession(response.data);
  return response.data;
};

api.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      shouldSkipRefresh(originalRequest.url)
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      refreshPromise = refreshPromise || refreshSession();
      const refreshed = await refreshPromise;
      refreshPromise = null;
      originalRequest.headers.Authorization = `Bearer ${refreshed.access_token}`;
      return api(originalRequest);
    } catch (refreshError) {
      refreshPromise = null;
      clearAuthSession();
      if (window.location.pathname !== '/auth') {
        window.location.href = '/auth?mode=login';
      }
      return Promise.reject(refreshError);
    }
  }
);

export const mockLogin = async (
  email: string,
  password: string
): Promise<AuthResponse> => {
  const response = await api.post<AuthResponse>('/auth/login', { email, password });
  return response.data;
};

export const mockRegister = async (
  email: string,
  password: string
): Promise<AuthResponse> => {
  const response = await api.post<AuthResponse>('/auth/register', { email, password });
  return response.data;
};

export const fetchCurrentUser = async (): Promise<User> => {
  const response = await api.get<User>('/auth/me');
  return response.data;
};

export const logoutRequest = async (): Promise<void> => {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return;
  await api.post('/auth/logout', { refresh_token: refreshToken });
};

export const fetchAdminUsers = async (): Promise<AdminUserSummary[]> => {
  const response = await api.get<AdminUserSummary[]>('/admin/users');
  return response.data;
};

export const updateAdminUserRole = async (
  userId: string | number,
  role: 'user' | 'admin'
): Promise<AdminUserSummary> => {
  const response = await api.patch<AdminUserSummary>(`/admin/users/${userId}/role`, { role });
  return response.data;
};

export const mockUpload = async (file: File): Promise<string> => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await api.post('/process', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  return response.data.url;
};

export const mockFetchGallery = async (
  query: GalleryQuery = {}
): Promise<GalleryResponse> => {
  const response = await api.get('/gallery', { params: query });
  return response.data;
};

export const updateGalleryImage = async (
  id: string | number,
  title: string
): Promise<ProcessedImage> => {
  const response = await api.patch(`/gallery/${id}`, { title });
  return response.data;
};

export const deleteGalleryImage = async (id: string | number): Promise<void> => {
  await api.delete(`/gallery/${id}`);
};

export const downloadGalleryImage = async (image: ProcessedImage): Promise<void> => {
  const response = await api.get(`/gallery/${image.id}/download`, {
    responseType: 'blob',
  });
  const objectUrl = window.URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `nullify_${image.original_filename}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(objectUrl);
};

export const checkPasswordRisk = async (password: string): Promise<PasswordRiskResult> => {
  const response = await api.post('/integrations/password-risk', { password });
  return response.data;
};
