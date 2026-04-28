import type { CommentService } from '../../domain/interaction/services/comment.service.js';
import type { Comment } from '../../domain/interaction/entities/comment.js';

export class EditCommentUseCase {
  constructor(private readonly comments: CommentService) {}

  async execute(commentId: string, requesterId: string, body: string): Promise<Comment> {
    return this.comments.editComment(commentId, requesterId, body);
  }
}
