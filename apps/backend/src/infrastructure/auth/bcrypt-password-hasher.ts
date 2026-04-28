import bcrypt from 'bcryptjs';
import type { PasswordHasher } from '../../domain/auth/services/password-hasher.js';
import type { PlaintextPassword } from '../../domain/auth/value-objects/plaintext-password.js';

export class BcryptPasswordHasher implements PasswordHasher {
  constructor(private readonly cost: number = 12) {}

  hash(password: PlaintextPassword): Promise<string> {
    return bcrypt.hash(password.value, this.cost);
  }

  verify(password: PlaintextPassword, hash: string): Promise<boolean> {
    return bcrypt.compare(password.value, hash);
  }
}
