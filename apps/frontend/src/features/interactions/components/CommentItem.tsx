import { useState } from 'react';
import { useAuth } from '../../../shared/auth/auth-context';
import type { CommentNode } from '../types';
import type { UseMutationResult } from '@tanstack/react-query';
import type { Comment } from '../types';
import { CommentComposer } from './CommentComposer';

interface PostInput { body: string; parentId: string | null }
interface EditInput { commentId: string; body: string }

interface Props {
  node: CommentNode;
  post: UseMutationResult<Comment, Error, PostInput>;
  edit: UseMutationResult<Comment, Error, EditInput>;
  remove: UseMutationResult<void, Error, string>;
}

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function CommentItem({ node, post, edit, remove }: Props) {
  const { user } = useAuth();
  const [isReplying, setIsReplying] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const isAuthor = user?.id === node.authorId;
  const isDeleted = node.deletedAt !== null;
  const canManage = isAuthor && !isDeleted;

  const handlePostReply = async (body: string): Promise<void> => {
    await post.mutateAsync({ body, parentId: node.id });
    setIsReplying(false);
  };

  const handleEdit = async (body: string): Promise<void> => {
    await edit.mutateAsync({ commentId: node.id, body });
    setIsEditing(false);
  };

  const handleDelete = (): void => {
    if (window.confirm('Delete this comment? This cannot be undone.')) {
      remove.mutate(node.id);
    }
  };

  return (
    <article
      className="border-l-2 border-line pl-4"
      data-testid={`comment-${node.id}`}
      data-depth={node.depth}
    >
      <header className="flex items-center gap-2 mb-2 text-xs">
        <span className={`font-medium ${isDeleted ? 'text-ink-faint italic' : 'text-ink'}`}>
          {isDeleted ? '[deleted]' : (node.authorEmail ?? node.authorId)}
        </span>
        <span className="text-ink-faint">•</span>
        <time className="text-ink-muted" dateTime={node.createdAt}>
          {formatTimestamp(node.createdAt)}
        </time>
        {node.editedAt && !isDeleted && (
          <span className="text-ink-faint italic">(edited)</span>
        )}
      </header>

      {isEditing ? (
        <CommentComposer
          initialBody={node.body}
          submitLabel="Save"
          placeholder="Edit your comment…"
          onSubmit={handleEdit}
          onCancel={() => setIsEditing(false)}
          isSubmitting={edit.isPending}
          autoFocus
        />
      ) : (
        <div
          className="prose prose-stone prose-sm max-w-none text-ink"
          dangerouslySetInnerHTML={{ __html: node.sanitizedBody }}
        />
      )}

      {!isEditing && !isDeleted && (
        <div className="flex gap-4 mt-2 text-xs">
          <button
            type="button"
            onClick={() => setIsReplying((v) => !v)}
            className="text-ink-muted hover:text-ink"
          >
            {isReplying ? 'Cancel reply' : 'Reply'}
          </button>
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="text-ink-muted hover:text-ink"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={remove.isPending}
                className="text-terracotta hover:underline disabled:opacity-50"
              >
                Delete
              </button>
            </>
          )}
        </div>
      )}

      {isReplying && (
        <div className="mt-3">
          <CommentComposer
            onSubmit={handlePostReply}
            onCancel={() => setIsReplying(false)}
            submitLabel="Reply"
            placeholder={`Reply to this comment…`}
            isSubmitting={post.isPending}
            autoFocus
          />
        </div>
      )}

      {node.children.length > 0 && (
        <div className="mt-4 space-y-4">
          {node.children.map((child) => (
            <CommentItem key={child.id} node={child} post={post} edit={edit} remove={remove} />
          ))}
        </div>
      )}
    </article>
  );
}
