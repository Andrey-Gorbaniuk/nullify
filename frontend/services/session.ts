import { AuthResponse, User } from '../types';

export const ACCESS_TOKEN_KEY = 'nullify_access_token';
export const REFRESH_TOKEN_KEY = 'nullify_refresh_token';
export const LEGACY_TOKEN_KEY = 'nullify_token';

export const getAccessToken = () =>
  localStorage.getItem(ACCESS_TOKEN_KEY) || localStorage.getItem(LEGACY_TOKEN_KEY);

export const getRefreshToken = () => localStorage.getItem(REFRESH_TOKEN_KEY);

export const storeAuthSession = (response: AuthResponse) => {
  localStorage.setItem(ACCESS_TOKEN_KEY, response.access_token);
  localStorage.setItem(REFRESH_TOKEN_KEY, response.refresh_token);
  localStorage.setItem(LEGACY_TOKEN_KEY, response.access_token);
};

export const clearAuthSession = () => {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(LEGACY_TOKEN_KEY);
};

export const parseJwtUser = (token: string): User | null => {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      window.atob(base64).split('').map((char) => (
        `%${(`00${char.charCodeAt(0).toString(16)}`).slice(-2)}`
      )).join('')
    );
    const decoded = JSON.parse(jsonPayload);
    if (!decoded.sub) return null;
    return {
      id: decoded.user_id || '0',
      email: decoded.sub,
      role: decoded.role || 'user',
      created_at: new Date().toISOString(),
    };
  } catch {
    return null;
  }
};
