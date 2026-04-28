import { describe, expect, it, vi } from 'vitest';
import { CredentialAuthenticator } from './credential-authenticator.js';
import { Email } from '../value-objects/email.js';
import { PlaintextPassword } from '../value-objects/plaintext-password.js';
import { InvalidCredentialsError } from '../errors/index.js';
import type { User } from '../entities/user.js';
import type { UserRepository } from '../ports/user-repository.js';
import type { PasswordHasher } from './password-hasher.js';
import { Role } from '@ai-content/db';

const knownUser: User = {
  id: 'u1',
  email: 'real@example.com',
  passwordHash: 'real-hash',
  displayName: 'Real',
  role: Role.REVIEWER,
  status: 'active',
};

function makeRepo(found: User | null): UserRepository {
  return {
    findActiveByEmail: vi.fn().mockResolvedValue(found),
    findActiveById: vi.fn().mockResolvedValue(found),
  };
}

function makeHasher(verifyResult: boolean | ((hash: string) => boolean)): PasswordHasher {
  return {
    hash: vi.fn().mockResolvedValue('any'),
    verify: vi.fn().mockImplementation(async (_pw, hash: string) => {
      return typeof verifyResult === 'function' ? verifyResult(hash) : verifyResult;
    }),
  };
}

describe('CredentialAuthenticator', () => {
  it('returns the user on a correct password', async () => {
    const repo = makeRepo(knownUser);
    const hasher = makeHasher(true);
    const auth = new CredentialAuthenticator(repo, hasher);
    const user = await auth.authenticate(
      Email.of('real@example.com'),
      PlaintextPassword.of('correct-horse'),
    );
    expect(user).toBe(knownUser);
  });

  it('throws InvalidCredentialsError on wrong password', async () => {
    const repo = makeRepo(knownUser);
    const hasher = makeHasher(false);
    const auth = new CredentialAuthenticator(repo, hasher);
    await expect(
      auth.authenticate(Email.of('real@example.com'), PlaintextPassword.of('wrong-pass')),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it('throws InvalidCredentialsError on unknown email AND still calls verify (timing defense)', async () => {
    const repo = makeRepo(null);
    const hasher = makeHasher(false);
    const auth = new CredentialAuthenticator(repo, hasher);
    await expect(
      auth.authenticate(Email.of('ghost@example.com'), PlaintextPassword.of('any-pass-123')),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(hasher.verify).toHaveBeenCalledTimes(1);
  });

  it('returns the same error type for both failure modes (no enumeration)', async () => {
    const wrongPasswordAuth = new CredentialAuthenticator(makeRepo(knownUser), makeHasher(false));
    const unknownEmailAuth = new CredentialAuthenticator(makeRepo(null), makeHasher(false));
    const e1 = await wrongPasswordAuth
      .authenticate(Email.of('real@example.com'), PlaintextPassword.of('bad-pass-1'))
      .catch((e) => e);
    const e2 = await unknownEmailAuth
      .authenticate(Email.of('ghost@example.com'), PlaintextPassword.of('bad-pass-2'))
      .catch((e) => e);
    expect(e1.constructor).toBe(e2.constructor);
    expect(e1.message).toBe(e2.message);
  });
});
