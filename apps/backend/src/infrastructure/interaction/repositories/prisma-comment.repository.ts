import type { PrismaClient } from '@ai-content/db';
import type { ICommentRepository } from '../../../domain/interaction/ports/comment.repository.js';
import type { Comment, CreateCommentData } from '../../../domain/interaction/entities/comment.js';

export class PrismaCommentRepository implements ICommentRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateCommentData): Promise<Comment> {
    const row = await this.prisma.comment.create({
      data: {
        contentId: data.contentId,
        authorId: data.authorId,
        parentId: data.parentId,
        body: data.body,
        sanitizedBody: data.sanitizedBody,
      },
      include: { author: { select: { email: true } } },
    });
    return { ...row, authorEmail: row.author.email };
  }

  async findById(id: string): Promise<Comment | null> {
    const row = await this.prisma.comment.findUnique({
      where: { id },
      include: { author: { select: { email: true } } },
    });
    if (!row) return null;
    return { ...row, authorEmail: row.author.email };
  }

  async findByContent(contentId: string): Promise<Comment[]> {
    const rows = await this.prisma.comment.findMany({
      where: { contentId },
      orderBy: { createdAt: 'asc' },
      include: { author: { select: { email: true } } },
    });
    return rows.map((row) => ({ ...row, authorEmail: row.author.email }));
  }

  async update(
    id: string,
    patch: Partial<Pick<Comment, 'body' | 'sanitizedBody' | 'editedAt' | 'deletedAt'>>,
  ): Promise<Comment> {
    const row = await this.prisma.comment.update({
      where: { id },
      data: patch,
      include: { author: { select: { email: true } } },
    });
    return { ...row, authorEmail: row.author.email };
  }

  async getDepth(commentId: string): Promise<number> {
    let depth = 0;
    let currentId: string | null = commentId;
    while (currentId) {
      const row: { parentId: string | null } | null = await this.prisma.comment.findUnique({
        where: { id: currentId },
        select: { parentId: true },
      });
      if (!row || !row.parentId) break;
      depth++;
      currentId = row.parentId;
      if (depth > 6) break;
    }
    return depth;
  }
}
