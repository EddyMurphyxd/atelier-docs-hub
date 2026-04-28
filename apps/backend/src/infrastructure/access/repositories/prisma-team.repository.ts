import type { PrismaClient } from '@ai-content/db';
import type { TeamRepository, TeamMemberRepository, Team } from '../../../domain/access/ports/team.repository.js';

export class PrismaTeamRepository implements TeamRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<Team | null> {
    return this.prisma.team.findUnique({ where: { id } });
  }

  async findAll(opts: { cursor?: string; limit: number }) {
    const items = await this.prisma.team.findMany({
      take: opts.limit + 1,
      ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
      orderBy: { createdAt: 'asc' },
      include: { _count: { select: { members: true } } },
    });
    const hasMore = items.length > opts.limit;
    const page = hasMore ? items.slice(0, opts.limit) : items;
    return {
      items: page.map((t) => ({ ...t, memberCount: t._count.members })),
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
    };
  }

  async create(data: { name: string; description?: string }): Promise<Team> {
    return this.prisma.team.create({ data });
  }
}

export class PrismaTeamMemberRepository implements TeamMemberRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getTeamIdsForUser(userId: string): Promise<string[]> {
    const rows = await this.prisma.teamMember.findMany({ where: { userId }, select: { teamId: true } });
    return rows.map((r) => r.teamId);
  }

  async addMember(teamId: string, userId: string): Promise<void> {
    await this.prisma.teamMember.upsert({
      where: { userId_teamId: { userId, teamId } },
      create: { userId, teamId },
      update: {},
    });
  }

  async removeMember(teamId: string, userId: string): Promise<void> {
    await this.prisma.teamMember.deleteMany({ where: { teamId, userId } });
  }

  async findByTeam(teamId: string) {
    const rows = await this.prisma.teamMember.findMany({ where: { teamId } });
    return rows.map((r) => ({ userId: r.userId, teamId: r.teamId, joinedAt: new Date() }));
  }
}
