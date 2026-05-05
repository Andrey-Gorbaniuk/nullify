export interface User {
  id: string | number;
  email: string;
  role: 'user' | 'admin';
  created_at?: string;
}

export interface AuthResponse {
  token: string;
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  refresh_expires_at?: string;
  user: User;
}

export interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
}

export interface AdminUserSummary {
  id: string | number;
  email: string;
  role: 'user' | 'admin';
  created_at?: string;
}

export interface ProcessedImage {
  id: string | number;
  user_id?: string | number;
  original_filename: string;
  title?: string | null;
  processed_file_path: string;
  storage_key?: string | null;
  content_type?: string | null;
  file_size_bytes?: number;
  created_at: string;
}

export interface GalleryQuery {
  search?: string;
  content_type?: string;
  created_from?: string;
  created_to?: string;
  sort_by?: 'created_at' | 'original_filename' | 'title' | 'file_size_bytes';
  sort_order?: 'asc' | 'desc';
  page?: number;
  page_size?: number;
}

export interface GalleryResponse {
  items: ProcessedImage[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface PasswordRiskResult {
  exposed_count: number;
  is_exposed: boolean;
  checked_prefix: string;
  provider: string;
}

export enum ProcessState {
  IDLE = 'IDLE',
  UPLOADING = 'UPLOADING',
  PROCESSING = 'PROCESSING',
  COMPLETE = 'COMPLETE',
}
