import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addComment, deleteComment, editComment, listComments } from '../api/comments';
import { buildCommentTree } from '../utils/buildCommentTree';
import type { Comment, CommentNode } from '../types';

interface PostInput {
  body: string;
  parentId: string | null;
}

interface EditInput {
  commentId: string;
  body: string;
}

export function useComments(contentId: string, enabled = true) {
  const qc = useQueryClient();
  const queryKey = ['comments', contentId] as const;

  const query = useQuery({
    queryKey,
    queryFn: () => listComments(contentId),
    enabled: enabled && !!contentId,
    retry: false,
  });

  const invalidate = (): void => {
    void qc.invalidateQueries({ queryKey });
  };

  const post = useMutation<Comment, Error, PostInput>({
    mutationFn: (input) => addComment(contentId, input.body, input.parentId),
    onSuccess: invalidate,
  });

  const edit = useMutation<Comment, Error, EditInput>({
    mutationFn: (input) => editComment(contentId, input.commentId, input.body),
    onSuccess: invalidate,
  });

  const remove = useMutation<void, Error, string>({
    mutationFn: (commentId) => deleteComment(contentId, commentId),
    onSuccess: invalidate,
  });

  const tree: CommentNode[] = query.data ? buildCommentTree(query.data) : [];

  return {
    tree,
    flat: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    post,
    edit,
    remove,
  };
}
