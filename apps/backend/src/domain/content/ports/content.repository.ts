import type { Content } from '@ai-content/db';

export interface ContentPage {
  items: Content[];
  nextCursor: string | null;
}

export interface IContentRepository {
  save(data: Omit<Content, 'id' | 'createdAt' | 'updatedAt'>): Promise<Content>;
  findById(id: string): Promise<Content | null>;
  findByOwner(ownerId: string, cursor?: string, limit?: number): Promise<ContentPage>;
  update(id: string, patch: Partial<Pick<Content, 'title' | 'description' | 'tags' | 'visibility' | 'publishedAt' | 'embeddingPending'>>): Promise<Content>;
}
