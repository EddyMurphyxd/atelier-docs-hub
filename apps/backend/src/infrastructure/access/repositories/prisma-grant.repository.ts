import type { PrismaClient } from '@ai-content/db';
import type { ContentGrantRepository, UpsertGrantData } from '../../../domain/access/ports/content-grant.repository.js';
import type { ContentGrant } from '../../../domain/access/entities/content-grant.js';

export class PrismaContentGrantRepository implements ContentGrantRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findForContent(contentId: string): Promise<ContentGrant[]> {
    return this.prisma.contentGrant.findMany({ where: { contentId }, orderBy: { createdAt: 'desc' } }) as Promise<ContentGrant[]>;
  }

  async upsert(data: UpsertGrantData): Promise<ContentGrant> {
    return this.prisma.contentGrant.upsert({
      where: {
        contentId_granteeType_granteeId: {
          contentId: data.contentId,
          granteeType: data.granteeType,
          granteeId: data.granteeId,
        },
      },
      create: {
        contentId: data.contentId,
        granteeType: data.granteeType,
        granteeId: data.granteeId,
        grantedBy: data.grantedBy,
        expiresAt: data.expiresAt,
      },
      update: { expiresAt: data.expiresAt, revokedAt: null },
    }) as Promise<ContentGrant>;
  }

  async revoke(grantId: string, revokedBy: string): Promise<void> {
    await this.prisma.contentGrant.update({
      where: { id: grantId },
      data: { revokedAt: new Date() },
    });
    void revokedBy;
  }
}
