import { describe, it, expect, vi } from 'vitest';
import { UserAdminService } from './user-admin.service.js';
import type { UserAdminRepository, AccessUser } from '../ports/user.repository.js';
import type { PasswordHasher } from '../../auth/services/password-hasher.js';
import { ConflictError, ValidationError } from '../errors/index.js';
import { Role } from '@ai-content/db';

const fakeUser = (overrides: Partial<AccessUser> = {}): AccessUser => ({
  id: 'u1',
  email: 'a@b.com',
  displayName: 'A',
  role: Role.REVIEWER,
  active: true,
  passwordHash: 'hash',
  createdAt: new Date(),
  ...overrides,
});

function makeRepo(overrides: Partial<UserAdminRepository> = {}): UserAdminRepository {
  return {
    findById: vi.fn().mockResolvedValue(null),
    findByEmail: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue({ items: [], nextCursor: null }),
    create: vi.fn().mockResolvedValue(fakeUser()),
    setActive: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

const fakeHasher: PasswordHasher = {
  hash: vi.fn().mockResolvedValue('hashed'),
  verify: vi.fn().mockResolvedValue(true),
};

describe('UserAdminService', () => {
  it('creates a user when email is not taken', async () => {
    const repo = makeRepo();
    const svc = new UserAdminService(repo, fakeHasher);
    await svc.createUser('New@Example.Com', Role.REVIEWER, 'password123', 'New User');
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'new@example.com', role: Role.REVIEWER }),
    );
  });

  it('throws ConflictError when email already exists', async () => {
    const repo = makeRepo({ findByEmail: vi.fn().mockResolvedValue(fakeUser()) });
    const svc = new UserAdminService(repo, fakeHasher);
    await expect(svc.createUser('a@b.com', Role.REVIEWER, 'password123', 'A')).rejects.toBeInstanceOf(ConflictError);
  });

  it('throws ValidationError when deactivating own account', async () => {
    const repo = makeRepo({ findById: vi.fn().mockResolvedValue(fakeUser({ id: 'u1' })) });
    const svc = new UserAdminService(repo, fakeHasher);
    await expect(svc.deactivateUser('u1', 'u1')).rejects.toBeInstanceOf(ValidationError);
  });

  it('deactivates another user successfully', async () => {
    const repo = makeRepo({ findById: vi.fn().mockResolvedValue(fakeUser({ id: 'u2' })) });
    const svc = new UserAdminService(repo, fakeHasher);
    await svc.deactivateUser('u2', 'u1');
    expect(repo.setActive).toHaveBeenCalledWith('u2', false);
  });

  it('throws ValidationError when target user not found', async () => {
    const repo = makeRepo({ findById: vi.fn().mockResolvedValue(null) });
    const svc = new UserAdminService(repo, fakeHasher);
    await expect(svc.deactivateUser('nonexistent', 'u1')).rejects.toBeInstanceOf(ValidationError);
  });

  it('hashes the password before storing', async () => {
    const repo = makeRepo();
    const svc = new UserAdminService(repo, fakeHasher);
    await svc.createUser('x@y.com', Role.CREATOR, 'password123', 'X');
    expect(fakeHasher.hash).toHaveBeenCalled();
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ passwordHash: 'hashed' }));
  });
});
