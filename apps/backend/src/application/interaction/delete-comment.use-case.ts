import type { Role } from '@ai-content/db';
import type { CommentService } from '../../domain/interaction/services/comment.service.js';

export class DeleteCommentUseCase {
  constructor(private readonly comments: CommentService) {}

  async execute(commentId: string, requesterId: string, role: Role): Promise<void> {
    return this.comments.deleteComment(commentId, requesterId, role);
  }
}
