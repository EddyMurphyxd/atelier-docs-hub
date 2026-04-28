import { Email } from '../value-objects/email.js';
import { PlaintextPassword } from '../value-objects/plaintext-password.js';
import { InvalidCredentialsError } from '../errors/index.js';
import type { User } from '../entities/user.js';
import type { UserRepository } from '../ports/user-repository.js';
import type { PasswordHasher } from './password-hasher.js';

const DUMMY_HASH = '$2b$12$abcdefghijklmnopqrstuuW8B0bC0HyzNX5zP3a3yVhTuZ5o6c5yC';

export class CredentialAuthenticator {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async authenticate(email: Email, password: PlaintextPassword): Promise<User> {
    const user = await this.users.findActiveByEmail(email.value);
    if (!user) {
      await this.hasher.verify(password, DUMMY_HASH);
      throw new InvalidCredentialsError();
    }
    const ok = await this.hasher.verify(password, user.passwordHash);
    if (!ok) {
      throw new InvalidCredentialsError();
    }
    return user;
  }
}
