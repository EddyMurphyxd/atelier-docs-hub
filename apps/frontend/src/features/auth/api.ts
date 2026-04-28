import { api } from '../../shared/api/client';
import type { Envelope, User } from '../../shared/types';

interface LoginResponse {
  token: string;
  expiresAt: string;
  user: User;
}

export async function loginRequest(email: string, password: string): Promise<LoginResponse> {
  const res = await api.post<Envelope<LoginResponse>>('/api/v1/auth/login', { email, password });
  return res.data;
}
