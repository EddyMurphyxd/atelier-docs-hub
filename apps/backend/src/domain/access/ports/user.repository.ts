import type { Role } from '@ai-content/db';

export interface AccessUser {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  active: boolean;
  passwordHash: string;
  createdAt: Date;
}

export interface CreateUserData {
  email: string;
  role: Role;
  passwordHash: string;
  displayName: string;
}

export interface UserAdminRepository {
  findById(id: string): Promise<AccessUser | null>;
  findByEmail(email: string): Promise<AccessUser | null>;
  findAll(opts: { cursor?: string; limit: number }): Promise<{ items: AccessUser[]; nextCursor: string | null }>;
  create(data: CreateUserData): Promise<AccessUser>;
  setActive(id: string, active: boolean): Promise<void>;
}
