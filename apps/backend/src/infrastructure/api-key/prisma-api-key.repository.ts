import type { PrismaClient } from '@ai-content/db';
import type { ApiKey } from '../../domain/api-key/entities/api-key.js';
import type {
  ApiKeyRepository,
  CreateApiKeyInput,
} from '../../domain/api-key/ports/api-key-repository.js';

export class PrismaApiKeyRepository implements ApiKeyRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(input: CreateApiKeyInput): Promise<ApiKey> {
    const row = await this.prisma.apiKey.create({
      data: {
        id: input.id,
        userId: input.userId,
        label: input.label,
        hash: input.hash,
        prefix: input.prefix,
      },
    });
    return toDomain(row);
  }

  async findActiveByPrefix(prefix: string): Promise<ApiKey[]> {
    const rows = await this.prisma.apiKey.findMany({
      where: { prefix, revokedAt: null },
    });
    return rows.map(toDomain);
  }

  async findById(id: string): Promise<ApiKey | null> {
    const row = await this.prisma.apiKey.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async listByUser(userId: string): Promise<ApiKey[]> {
    const rows = await this.prisma.apiKey.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toDomain);
  }

  async markUsed(id: string, at: Date): Promise<void> {
    await this.prisma.apiKey.update({ where: { id }, data: { lastUsedAt: at } });
  }

  async revoke(id: string, at: Date): Promise<void> {
    await this.prisma.apiKey.update({ where: { id }, data: { revokedAt: at } });
  }
}

type Row = {
  id: string;
  userId: string;
  label: string;
  hash: string;
  prefix: string;
  createdAt: Date;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
};

function toDomain(row: Row): ApiKey {
  return {
    id: row.id,
    userId: row.userId,
    label: row.label,
    hash: row.hash,
    prefix: row.prefix,
    createdAt: row.createdAt,
    lastUsedAt: row.lastUsedAt,
    revokedAt: row.revokedAt,
  };
}
