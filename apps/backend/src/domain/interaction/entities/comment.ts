export interface Comment {
  id: string;
  contentId: string;
  authorId: string;
  authorEmail: string;
  parentId: string | null;
  body: string;
  sanitizedBody: string;
  editedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateCommentData {
  contentId: string;
  authorId: string;
  parentId: string | null;
  body: string;
  sanitizedBody: string;
}
