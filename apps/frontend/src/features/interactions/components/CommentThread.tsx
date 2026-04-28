import { ApiError } from '../../../shared/api/client';
import { useComments } from '../hooks/useComments';
import { CommentComposer } from './CommentComposer';
import { CommentItem } from './CommentItem';

interface Props {
  contentId: string;
}

export function CommentThread({ contentId }: Props) {
  const { tree, isLoading, isError, error, post, edit, remove } = useComments(contentId);

  if (isError && error instanceof ApiError && error.status === 403) return null;

  if (isLoading) {
    return <div className="text-ink-muted text-sm">Loading comments…</div>;
  }

  if (isError) {
    return <div className="text-terracotta text-sm">Could not load comments.</div>;
  }

  return (
    <div className="space-y-6">
      <CommentComposer
        onSubmit={(body) => post.mutateAsync({ body, parentId: null })}
        submitLabel="Post comment"
        placeholder="Share your thoughts… Be the first to leave feedback."
        isSubmitting={post.isPending}
      />

      {tree.length === 0 ? (
        <p className="text-ink-muted text-sm">No comments yet. Be the first to share feedback.</p>
      ) : (
        <ul className="space-y-5" aria-label="Comments">
          {tree.map((node) => (
            <li key={node.id}>
              <CommentItem node={node} post={post} edit={edit} remove={remove} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
