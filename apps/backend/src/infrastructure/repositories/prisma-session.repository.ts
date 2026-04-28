import type { PrismaClient } from '@ai-content/db';
import type { Session } from '../../domain/auth/entities/session.js';
import type {
  CreateSessionInput,
  SessionRepository,
} from '../../domain/auth/ports/session-repository.js';

export class PrismaSessionRepository implements SessionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(input: CreateSessionInput): Promise<Session> {
    const row = await this.prisma.session.create({
      data: {
        userId: input.userId,
        jti: input.jti,
        issuedAt: input.issuedAt,
        expiresAt: input.expiresAt,
        userAgent: input.userAgent,
        ip: input.ip,
      },
    });
    return {
      id: row.id,
      userId: row.userId,
      jti: row.jti,
      issuedAt: row.issuedAt,
      expiresAt: row.expiresAt,
      userAgent: row.userAgent,
      ip: row.ip,
    };
  }

  async findByJti(jti: string): Promise<Session | null> {
    const row = await this.prisma.session.findUnique({ where: { jti } });
    if (!row) return null;
    return {
      id: row.id,
      userId: row.userId,
      jti: row.jti,
      issuedAt: row.issuedAt,
      expiresAt: row.expiresAt,
      userAgent: row.userAgent,
      ip: row.ip,
    };
  }
}
