import { api } from '../../../shared/api/client';
import type { Envelope } from '../../../shared/types';
import type { Comment } from '../types';

export async function listComments(contentId: string): Promise<Comment[]> {
  const res = await api.get<Envelope<Comment[]>>(`/api/v1/content/${contentId}/comments`);
  return res.data;
}

export async function addComment(
  contentId: string,
  body: string,
  parentId: string | null = null,
): Promise<Comment> {
  const res = await api.post<Envelope<Comment>>(
    `/api/v1/content/${contentId}/comments`,
    { body, parentId },
  );
  return res.data;
}

export async function editComment(
  contentId: string,
  commentId: string,
  body: string,
): Promise<Comment> {
  const res = await api.patch<Envelope<Comment>>(
    `/api/v1/content/${contentId}/comments/${commentId}`,
    { body },
  );
  return res.data;
}

export async function deleteComment(contentId: string, commentId: string): Promise<void> {
  await api.delete<void>(`/api/v1/content/${contentId}/comments/${commentId}`);
}
