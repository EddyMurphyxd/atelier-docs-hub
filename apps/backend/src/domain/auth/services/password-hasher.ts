import { PlaintextPassword } from '../value-objects/plaintext-password.js';

export interface PasswordHasher {
  hash(password: PlaintextPassword): Promise<string>;
  verify(password: PlaintextPassword, hash: string): Promise<boolean>;
}
