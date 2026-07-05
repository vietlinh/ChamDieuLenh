export type UserRole = 'operator' | 'admin';
export type Gender = 'male' | 'female' | 'other';

export interface PersonCreate {
  full_name: string;
  gender: Gender;
  age?: number | null;
  rank?: string | null;
  insignia?: string | null;
}

export interface RegisterRequest {
  username: string;
  password: string;
  role?: UserRole;
  person: PersonCreate;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}

export interface ResetPasswordRequest {
  username: string;
  /** Thông tin xác minh nội bộ: họ tên đã đăng ký của chủ tài khoản. */
  full_name: string;
  new_password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  role: UserRole;
  username: string;
}

export interface UserOut {
  id: number;
  username: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  full_name: string;
  gender: Gender;
}

/** Thông tin phiên đăng nhập lưu ở client */
export interface AuthSession {
  accessToken: string;
  username: string;
  role: UserRole;
  expiresAt: number; // epoch ms
}
