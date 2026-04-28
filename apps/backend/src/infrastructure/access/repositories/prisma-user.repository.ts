import type { PrismaClient } from '@ai-content/db';
import type { UserAdminRepository, AccessUser, CreateUserData } from '../../../domain/access/ports/user.repository.js';

export class PrismaUserAdminRepository implements UserAdminRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<AccessUser | null> {
    return this.prisma.user.findUnique({ where: { id } }) as Promise<AccessUser | null>;
  }

  async findByEmail(email: string): Promise<AccessUser | null> {
    return this.prisma.user.findUnique({ where: { email } }) as Promise<AccessUser | null>;
  }

  async findAll(opts: { cursor?: string; limit: number }) {
    const items = await this.prisma.user.findMany({
      take: opts.limit + 1,
      ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
      orderBy: { createdAt: 'asc' },
    });
    const hasMore = items.length > opts.limit;
    const page = hasMore ? items.slice(0, opts.limit) : items;
    return { items: page as AccessUser[], nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null };
  }

  async create(data: CreateUserData): Promise<AccessUser> {
    return this.prisma.user.create({ data }) as Promise<AccessUser>;
  }

  async setActive(id: string, active: boolean): Promise<void> {
    await this.prisma.user.update({ where: { id }, data: { active } });
  }
}
