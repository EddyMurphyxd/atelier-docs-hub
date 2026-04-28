import { Hono } from 'hono';
import type { Context } from 'hono';
import { z } from 'zod';
import type { AddCommentUseCase } from '../../application/interaction/add-comment.use-case.js';
import type { EditCommentUseCase } from '../../application/interaction/edit-comment.use-case.js';
import type { DeleteCommentUseCase } from '../../application/interaction/delete-comment.use-case.js';
import type { ListCommentsUseCase } from '../../application/interaction/list-comments.use-case.js';
import type { IAccessChecker } from '../../domain/access/services/access-checker.js';
import { AccessDeniedError } from '../../domain/access/errors/index.js';
import type { AppVariables } from '../../app.js';

const addCommentSchema = z.object({
  body: z.string().min(1).max(2000),
  parentId: z.string().optional().nullable(),
});

const editCommentSchema = z.object({
  body: z.string().min(1).max(2000),
});

export interface CommentRoutesDeps {
  addComment: AddCommentUseCase;
  editComment: EditCommentUseCase;
  deleteComment: DeleteCommentUseCase;
  listComments: ListCommentsUseCase;
}

async function checkAccess(
  c: Context<{ Variables: AppVariables }>,
  checker: IAccessChecker,
): Promise<void> {
  const identity = c.get('identity');
  const contentId = c.req.param('contentId')!;
  const linkToken = c.req.query('token') ?? undefined;
  const allowed = await checker.canAccess(identity.userId, contentId, identity.role, linkToken);
  if (!allowed) throw new AccessDeniedError();
}

export function buildCommentRoutes(
  deps: CommentRoutesDeps,
  checker: IAccessChecker,
): Hono<{ Variables: AppVariables }> {
  const app = new Hono<{ Variables: AppVariables }>();

  app.get('/:contentId/comments', async (c) => {
    await checkAccess(c, checker);
    const comments = await deps.listComments.execute(c.req.param('contentId')!);
    return c.json({ data: comments });
  });

  app.post('/:contentId/comments', async (c) => {
    await checkAccess(c, checker);
    const identity = c.get('identity');
    const input = addCommentSchema.parse(await c.req.json());
    const comment = await deps.addComment.execute(
      c.req.param('contentId')!,
      identity.userId,
      input.parentId ?? null,
      input.body,
    );
    return c.json({ data: comment }, 201);
  });

  app.patch('/:contentId/comments/:commentId', async (c) => {
    await checkAccess(c, checker);
    const identity = c.get('identity');
    const input = editCommentSchema.parse(await c.req.json());
    const comment = await deps.editComment.execute(
      c.req.param('commentId')!,
      identity.userId,
      input.body,
    );
    return c.json({ data: comment });
  });

  app.delete('/:contentId/comments/:commentId', async (c) => {
    await checkAccess(c, checker);
    const identity = c.get('identity');
    await deps.deleteComment.execute(
      c.req.param('commentId')!,
      identity.userId,
      identity.role,
    );
    return c.body(null, 204);
  });

  return app;
}
