import type { User } from '../entities/user.js';

export interface UserRepository {
  findActiveByEmail(email: string): Promise<User | null>;
  findActiveById(id: string): Promise<User | null>;
}
