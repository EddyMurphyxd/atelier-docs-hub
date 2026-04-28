import type { PrismaClient, Content } from '@ai-content/db';
import type { IContentRepository, ContentPage } from '../../../domain/content/ports/content.repository.js';

export class PrismaContentRepository implements IContentRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async save(data: Omit<Content, 'id' | 'createdAt' | 'updatedAt'>): Promise<Content> {
    return this.prisma.content.create({ data });
  }

  async findById(id: string): Promise<Content | null> {
    return this.prisma.content.findUnique({ where: { id } });
  }

  async findByOwner(ownerId: string, cursor?: string, limit = 20): Promise<ContentPage> {
    const take = Math.min(Math.max(1, limit), 100);

    const items = await this.prisma.content.findMany({
      where: { ownerId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
      ...(cursor
        ? {
            cursor: { id: cursor },
            skip: 1,
          }
        : {}),
    });

    const hasMore = items.length > take;
    const page = hasMore ? items.slice(0, take) : items;

    return {
      items: page,
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
    };
  }

  async update(
    id: string,
    patch: Partial<Pick<Content, 'title' | 'description' | 'tags' | 'visibility' | 'publishedAt' | 'embeddingPending'>>,
  ): Promise<Content> {
    return this.prisma.content.update({ where: { id }, data: patch });
  }
}
