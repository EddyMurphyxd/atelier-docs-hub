import { describe, it, expect, vi } from 'vitest';
import { PublishContentUseCase } from './publish-content.use-case.js';
import {
  ContentNotFoundError,
  ContentAlreadyPublishedError,
  ContentForbiddenError,
} from '../../domain/content/errors/index.js';
import type { IContentRepository } from '../../domain/content/ports/content.repository.js';
import type { IAccessServiceClient } from '../../domain/content/ports/access-service.client.js';
import type { Content } from '@ai-content/db';

const draft = (overrides: Partial<Content> = {}): Content => ({
  id: 'c1',
  title: 'Draft',
  description: null,
  tags: [],
  kind: 'TEXT',
  s3Key: 'content/c1/f.txt',
  mimeType: 'text/plain',
  sizeBytes: 10,
  checksum: 'abc',
  embeddingPending: false,
  visibility: 'TEAM',
  ownerId: 'u1',
  publishedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

function makeUseCase(content: Content | null = draft()) {
  const repo: IContentRepository = {
    save: vi.fn(),
    findById: vi.fn().mockResolvedValue(content),
    findByOwner: vi.fn(),
    update: vi.fn().mockImplementation((_id, patch) => Promise.resolve({ ...draft(), ...patch })),
  };
  const accessClient: IAccessServiceClient = {
    grantDefaultTeamAccess: vi.fn().mockResolvedValue(undefined),
  };
  const uc = new PublishContentUseCase(repo, accessClient);
  return { uc, repo, accessClient };
}

describe('PublishContentUseCase', () => {
  it('should publish a draft and set embeddingPending', async () => {
    const { uc, accessClient } = makeUseCase();

    const result = await uc.execute('c1', 'u1', 'CREATOR');

    expect(result.publishedAt).toBeDefined();
    expect(result.embeddingPending).toBe(true);
    expect(accessClient.grantDefaultTeamAccess).toHaveBeenCalledWith('c1', 'u1');
  });

  it('should throw ContentNotFoundError when content does not exist', async () => {
    const { uc } = makeUseCase(null);
    await expect(uc.execute('c1', 'u1', 'CREATOR')).rejects.toBeInstanceOf(ContentNotFoundError);
  });

  it('should throw ContentAlreadyPublishedError when already published', async () => {
    const { uc } = makeUseCase(draft({ publishedAt: new Date() }));
    await expect(uc.execute('c1', 'u1', 'CREATOR')).rejects.toBeInstanceOf(ContentAlreadyPublishedError);
  });

  it('should throw ContentForbiddenError when non-owner CREATOR tries to publish', async () => {
    const { uc } = makeUseCase(draft({ ownerId: 'other' }));
    await expect(uc.execute('c1', 'u1', 'CREATOR')).rejects.toBeInstanceOf(ContentForbiddenError);
  });

  it('should allow ADMIN to publish any content', async () => {
    const { uc } = makeUseCase(draft({ ownerId: 'other' }));
    const result = await uc.execute('c1', 'admin1', 'ADMIN');
    expect(result.publishedAt).toBeDefined();
  });
});
