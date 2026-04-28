import type { Comment, CreateCommentData } from '../entities/comment.js';

export interface ICommentRepository {
  create(data: CreateCommentData): Promise<Comment>;
  findById(id: string): Promise<Comment | null>;
  findByContent(contentId: string): Promise<Comment[]>;
  update(
    id: string,
    patch: Partial<Pick<Comment, 'body' | 'sanitizedBody' | 'editedAt' | 'deletedAt'>>,
  ): Promise<Comment>;
  getDepth(commentId: string): Promise<number>;
}
