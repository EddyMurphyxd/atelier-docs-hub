import type { Role } from '@ai-content/db';
import type { ICommentRepository } from '../ports/comment.repository.js';
import type { IMarkdownSanitizer } from '../ports/markdown-sanitizer.js';
import type { Comment } from '../entities/comment.js';
import {
  CommentNotFoundError,
  CommentForbiddenError,
  CommentAlreadyDeletedError,
  CommentDepthExceededError,
} from '../errors/index.js';

const MAX_BODY = 2000;
const MAX_DEPTH = 5;
const DELETED_MARKER = '[deleted]';

export class CommentService {
  constructor(
    private readonly comments: ICommentRepository,
    private readonly sanitizer: IMarkdownSanitizer,
  ) {}

  async addComment(
    contentId: string,
    authorId: string,
    parentId: string | null,
    body: string,
  ): Promise<Comment> {
    if (!body || body.length === 0) throw new Error('Comment body cannot be empty');
    if (body.length > MAX_BODY) throw new Error(`Comment body exceeds ${MAX_BODY} characters`);

    if (parentId) {
      const parent = await this.comments.findById(parentId);
      if (!parent || parent.contentId !== contentId) {
        throw new Error('Parent comment not found in this content');
      }
      const depth = await this.comments.getDepth(parentId);
      if (depth >= MAX_DEPTH) throw new CommentDepthExceededError();
    }

    const sanitizedBody = this.sanitizer.sanitize(body);
    return this.comments.create({ contentId, authorId, parentId, body, sanitizedBody });
  }

  async editComment(commentId: string, requesterId: string, newBody: string): Promise<Comment> {
    const comment = await this.comments.findById(commentId);
    if (!comment) throw new CommentNotFoundError(commentId);
    if (comment.deletedAt) throw new CommentAlreadyDeletedError();
    if (comment.authorId !== requesterId) throw new CommentForbiddenError();
    if (!newBody || newBody.length === 0) throw new Error('Comment body cannot be empty');
    if (newBody.length > MAX_BODY) throw new Error(`Comment body exceeds ${MAX_BODY} characters`);

    const sanitizedBody = this.sanitizer.sanitize(newBody);
    return this.comments.update(commentId, {
      body: newBody,
      sanitizedBody,
      editedAt: new Date(),
    });
  }

  async deleteComment(commentId: string, requesterId: string, role: Role): Promise<void> {
    const comment = await this.comments.findById(commentId);
    if (!comment) throw new CommentNotFoundError(commentId);
    if (comment.deletedAt) return;
    if (comment.authorId !== requesterId && role !== 'ADMIN') throw new CommentForbiddenError();

    await this.comments.update(commentId, {
      body: DELETED_MARKER,
      sanitizedBody: DELETED_MARKER,
      deletedAt: new Date(),
    });
  }

  async listComments(contentId: string): Promise<Comment[]> {
    return this.comments.findByContent(contentId);
  }
}
