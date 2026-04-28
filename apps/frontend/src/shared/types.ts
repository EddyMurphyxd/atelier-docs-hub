export type Role = 'CREATOR' | 'REVIEWER' | 'ADMIN';

export type ContentKind = 'IMAGE' | 'DOCUMENT' | 'CODE' | 'TEXT' | 'MARKDOWN';

export type Visibility = 'PRIVATE' | 'TEAM' | 'EXPLICIT';

export interface User {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  status?: 'ACTIVE' | 'INACTIVE';
}

export interface Team {
  id: string;
  name: string;
  description?: string | null;
  memberCount?: number;
}

export interface Content {
  id: string;
  title: string;
  description: string | null;
  tags: string[];
  kind: ContentKind;
  s3Key: string;
  mimeType: string;
  sizeBytes: number;
  checksum: string;
  embeddingPending: boolean;
  visibility: Visibility;
  ownerId: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContentPage {
  items: Content[];
  nextCursor: string | null;
}

export interface SearchHit extends Content {
  score: number;
}

export interface SearchPage {
  items: SearchHit[];
  nextCursor: string | null;
}

export interface PreviewUrl {
  url: string;
  expiresAt: string;
}

export interface Grant {
  id: string;
  contentId: string;
  granteeType: 'USER' | 'TEAM';
  granteeId: string;
  granteeName?: string;
  expiresAt: string | null;
  createdAt: string;
}

export interface ShareableLink {
  id: string;
  contentId: string;
  token: string;
  url: string;
  expiresAt: string;
}

export interface Envelope<T> {
  data: T;
  meta?: { total?: number; nextCursor?: string | null };
}
