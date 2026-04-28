import type { PrismaClient } from '@ai-content/db';
import type { IReactionRepository } from '../../../domain/interaction/ports/reaction.repository.js';
import type { Reaction, ReactionSummary } from '../../../domain/interaction/entities/reaction.js';
import {
  type ReactionEmoji,
  ReactionEmoji as RE,
} from '../../../domain/interaction/value-objects/reaction-emoji.js';

export class PrismaReactionRepository implements IReactionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async upsert(data: { contentId: string; userId: string; emoji: ReactionEmoji }): Promise<Reaction> {
    return this.prisma.reaction.upsert({
      where: { contentId_userId: { contentId: data.contentId, userId: data.userId } },
      create: { contentId: data.contentId, userId: data.userId, emoji: data.emoji },
      update: { emoji: data.emoji },
    }) as Promise<Reaction>;
  }

  async delete(contentId: string, userId: string): Promise<void> {
    await this.prisma.reaction.deleteMany({ where: { contentId, userId } });
  }

  async getSummary(contentId: string, viewerId: string): Promise<ReactionSummary> {
    const [rows, userRow] = await Promise.all([
      this.prisma.reaction.groupBy({
        by: ['emoji'],
        where: { contentId },
        _count: { emoji: true },
      }),
      this.prisma.reaction.findUnique({
        where: { contentId_userId: { contentId, userId: viewerId } },
        select: { emoji: true },
      }),
    ]);

    const userReaction = (userRow?.emoji ?? null) as ReactionEmoji | null;

    const counts = (Object.values(RE) as ReactionEmoji[]).map((emoji) => {
      const row = rows.find((r) => r.emoji === emoji);
      return {
        emoji,
        count: row?._count.emoji ?? 0,
        userReacted: userReaction === emoji,
      };
    });

    return { counts, userReaction };
  }
}
