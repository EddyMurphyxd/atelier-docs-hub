import type { PrismaClient } from '@ai-content/db';
import { PrismaReactionRepository } from './repositories/prisma-reaction.repository.js';
import { PrismaCommentRepository } from './repositories/prisma-comment.repository.js';
import { MarkedSanitizeHtmlSanitizer } from './sanitizer/marked-sanitize-html.sanitizer.js';
import { ReactionService } from '../../domain/interaction/services/reaction.service.js';
import { CommentService } from '../../domain/interaction/services/comment.service.js';
import { UpsertReactionUseCase } from '../../application/interaction/upsert-reaction.use-case.js';
import { RemoveReactionUseCase } from '../../application/interaction/remove-reaction.use-case.js';
import { GetReactionSummaryUseCase } from '../../application/interaction/get-reaction-summary.use-case.js';
import { AddCommentUseCase } from '../../application/interaction/add-comment.use-case.js';
import { EditCommentUseCase } from '../../application/interaction/edit-comment.use-case.js';
import { DeleteCommentUseCase } from '../../application/interaction/delete-comment.use-case.js';
import { ListCommentsUseCase } from '../../application/interaction/list-comments.use-case.js';
import type { ReactionRoutesDeps } from '../../api/interaction/reaction.routes.js';
import type { CommentRoutesDeps } from '../../api/interaction/comment.routes.js';

export interface InteractionDeps {
  reactions: ReactionRoutesDeps;
  comments: CommentRoutesDeps;
}

export function composeInteraction(prisma: PrismaClient): InteractionDeps {
  const reactionRepo = new PrismaReactionRepository(prisma);
  const commentRepo = new PrismaCommentRepository(prisma);
  const sanitizer = new MarkedSanitizeHtmlSanitizer();

  const reactionSvc = new ReactionService(reactionRepo);
  const commentSvc = new CommentService(commentRepo, sanitizer);

  const upsertReaction = new UpsertReactionUseCase(reactionSvc);
  const removeReaction = new RemoveReactionUseCase(reactionSvc);
  const getReactionSummary = new GetReactionSummaryUseCase(reactionSvc);
  const addComment = new AddCommentUseCase(commentSvc);
  const editComment = new EditCommentUseCase(commentSvc);
  const deleteComment = new DeleteCommentUseCase(commentSvc);
  const listComments = new ListCommentsUseCase(commentSvc);

  return {
    reactions: { upsertReaction, removeReaction, getReactionSummary },
    comments: { addComment, editComment, deleteComment, listComments },
  };
}
