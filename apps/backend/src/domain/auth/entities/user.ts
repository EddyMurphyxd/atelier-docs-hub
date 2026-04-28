import { Role } from '@ai-content/db';

export type UserStatus = 'active' | 'deactivated';

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  displayName: string;
  role: Role;
  status: UserStatus;
}
