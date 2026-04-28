import type { CommentService } from '../../domain/interaction/services/comment.service.js';
import type { Comment } from '../../domain/interaction/entities/comment.js';

export class ListCommentsUseCase {
  constructor(private readonly comments: CommentService) {}

  async execute(contentId: string): Promise<Comment[]> {
    return this.comments.listComments(contentId);
  }
}
