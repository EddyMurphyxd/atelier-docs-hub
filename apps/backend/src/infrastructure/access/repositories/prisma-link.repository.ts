import type { PrismaClient } from '@ai-content/db';
import type { ShareableLinkRepository, CreateLinkData } from '../../../domain/access/ports/shareable-link.repository.js';
import type { ShareableLink } from '../../../domain/access/entities/shareable-link.js';

export class PrismaShareableLinkRepository implements ShareableLinkRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByTokenHash(hash: string): Promise<ShareableLink | null> {
    return this.prisma.shareableLink.findUnique({ where: { tokenHash: hash } }) as Promise<ShareableLink | null>;
  }

  async findForContent(contentId: string): Promise<ShareableLink[]> {
    return this.prisma.shareableLink.findMany({
      where: { contentId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, contentId: true, createdBy: true, expiresAt: true, revokedAt: true, createdAt: true, tokenHash: false },
    }) as unknown as Promise<ShareableLink[]>;
  }

  async create(data: CreateLinkData): Promise<ShareableLink> {
    return this.prisma.shareableLink.create({ data }) as Promise<ShareableLink>;
  }

  async revoke(linkId: string, _revokedBy: string): Promise<void> {
    await this.prisma.shareableLink.update({
      where: { id: linkId },
      data: { revokedAt: new Date() },
    });
  }
}
