import type { Role } from '@ai-content/db';
import type { UserAdminRepository, AccessUser } from '../ports/user.repository.js';
import type { PasswordHasher } from '../../auth/services/password-hasher.js';
import { ConflictError, ValidationError } from '../errors/index.js';
import { PlaintextPassword } from '../../auth/value-objects/plaintext-password.js';

export class UserAdminService {
  constructor(
    private readonly users: UserAdminRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async createUser(email: string, role: Role, password: string, displayName: string): Promise<AccessUser> {
    const existing = await this.users.findByEmail(email.toLowerCase().trim());
    if (existing) throw new ConflictError(`Email already registered`);
    const pw = PlaintextPassword.of(password);
    const passwordHash = await this.hasher.hash(pw);
    return this.users.create({ email: email.toLowerCase().trim(), role, passwordHash, displayName });
  }

  async deactivateUser(targetId: string, requesterId: string): Promise<void> {
    if (targetId === requesterId) throw new ValidationError('Cannot deactivate own account');
    const user = await this.users.findById(targetId);
    if (!user) throw new ValidationError('User not found');
    await this.users.setActive(targetId, false);
  }
}
