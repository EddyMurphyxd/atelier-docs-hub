import type { PrismaClient } from '@ai-content/db';
import type {
  ContentAnalysisRecord,
  IAnalysisRepository,
} from '../../../domain/analysis/ports/analysis.repository.js';

export class PrismaAnalysisRepository implements IAnalysisRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(contentId: string): Promise<void> {
    await this.prisma.contentAnalysis.upsert({
      where: { contentId },
      create: { contentId, status: 'pending', aiTags: [] },
      update: {},
    });
  }

  async findByContentId(contentId: string): Promise<ContentAnalysisRecord | null> {
    const row = await this.prisma.contentAnalysis.findUnique({ where: { contentId } });
    if (!row) return null;
    return {
      contentId: row.contentId,
      status: row.status as ContentAnalysisRecord['status'],
      aiDescription: row.aiDescription,
      aiTags: row.aiTags,
      aiSuggestedTitle: row.aiSuggestedTitle,
      attempts: row.attempts,
      failureReason: row.failureReason,
      createdAt: row.createdAt,
      completedAt: row.completedAt,
    };
  }

  async setProcessing(contentId: string): Promise<void> {
    await this.prisma.contentAnalysis.update({
      where: { contentId },
      data: { status: 'processing' },
    });
  }

  async setComplete(
    contentId: string,
    result: { description: string; tags: string[]; suggestedTitle: string },
  ): Promise<void> {
    await this.prisma.contentAnalysis.update({
      where: { contentId },
      data: {
        status: 'complete',
        aiDescription: result.description,
        aiTags: result.tags,
        aiSuggestedTitle: result.suggestedTitle,
        completedAt: new Date(),
      },
    });
  }

  async setFailed(contentId: string, reason: string): Promise<void> {
    await this.prisma.contentAnalysis.update({
      where: { contentId },
      data: { status: 'failed', failureReason: reason },
    });
  }

  async incrementAttempts(contentId: string): Promise<void> {
    await this.prisma.contentAnalysis.update({
      where: { contentId },
      data: { attempts: { increment: 1 } },
    });
  }
}
