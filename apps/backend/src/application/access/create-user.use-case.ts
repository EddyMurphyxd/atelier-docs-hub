import type { Role } from '@ai-content/db';
import type { UserAdminService } from '../../domain/access/services/user-admin.service.js';
import type { AccessUser } from '../../domain/access/ports/user.repository.js';

export interface CreateUserInput {
  email: string;
  role: Role;
  password: string;
  displayName: string;
}

export class CreateUserUseCase {
  constructor(private readonly service: UserAdminService) {}
  execute(input: CreateUserInput): Promise<AccessUser> {
    return this.service.createUser(input.email, input.role, input.password, input.displayName);
  }
}
