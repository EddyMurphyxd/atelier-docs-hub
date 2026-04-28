import type { CommentService } from '../../domain/interaction/services/comment.service.js';
import type { Comment } from '../../domain/interaction/entities/comment.js';

export class AddCommentUseCase {
  constructor(private readonly comments: CommentService) {}

  async execute(
    contentId: string,
    authorId: string,
    parentId: string | null,
    body: string,
  ): Promise<Comment> {
    return this.comments.addComment(contentId, authorId, parentId, body);
  }
}
