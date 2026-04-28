import type { PrismaClient } from '@ai-content/db';
import type { User } from '../../domain/auth/entities/user.js';
import type { UserRepository } from '../../domain/auth/ports/user-repository.js';

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findActiveByEmail(email: string): Promise<User | null> {
    const row = await this.prisma.user.findUnique({ where: { email } });
    return toDomain(row);
  }

  async findActiveById(id: string): Promise<User | null> {
    const row = await this.prisma.user.findUnique({ where: { id } });
    return toDomain(row);
  }
}

type Row = Awaited<ReturnType<PrismaClient['user']['findUnique']>>;

function toDomain(row: Row): User | null {
  if (!row || !row.active) return null;
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.passwordHash,
    displayName: row.displayName,
    role: row.role,
    status: 'active',
  };
}
