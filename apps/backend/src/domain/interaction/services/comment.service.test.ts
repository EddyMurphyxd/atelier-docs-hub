import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CommentService } from './comment.service.js';
import type { ICommentRepository } from '../ports/comment.repository.js';
import type { IMarkdownSanitizer } from '../ports/markdown-sanitizer.js';
import {
  CommentNotFoundError,
  CommentForbiddenError,
  CommentAlreadyDeletedError,
  CommentDepthExceededError,
} from '../errors/index.js';
import type { Comment } from '../entities/comment.js';

function makeComment(overrides: Partial<Comment> = {}): Comment {
  return {
    id: 'cm1',
    contentId: 'c1',
    authorId: 'u1',
    authorEmail: 'author@test.com',
    parentId: null,
    body: 'hello',
    sanitizedBody: '<p>hello</p>',
    editedAt: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeRepo(overrides: Partial<ICommentRepository> = {}): ICommentRepository {
  return {
    create: vi.fn().mockResolvedValue(makeComment()),
    findById: vi.fn().mockResolvedValue(makeComment()),
    findByContent: vi.fn().mockResolvedValue([makeComment()]),
    update: vi.fn().mockImplementation((_id, patch) => Promise.resolve(makeComment(patch))),
    getDepth: vi.fn().mockResolvedValue(0),
    ...overrides,
  };
}

const fakeSanitizer: IMarkdownSanitizer = {
  sanitize: vi.fn((s) => `<p>${s}</p>`),
};

describe('CommentService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (fakeSanitizer.sanitize as ReturnType<typeof vi.fn>).mockImplementation((s: string) => `<p>${s}</p>`);
  });

  describe('addComment', () => {
    it('creates a comment with sanitized body', async () => {
      const repo = makeRepo();
      const svc = new CommentService(repo, fakeSanitizer);
      await svc.addComment('c1', 'u1', null, 'hello');
      expect(fakeSanitizer.sanitize).toHaveBeenCalledWith('hello');
      expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({
        contentId: 'c1', authorId: 'u1', parentId: null, body: 'hello', sanitizedBody: '<p>hello</p>',
      }));
    });

    it('throws when body is empty', async () => {
      const repo = makeRepo();
      const svc = new CommentService(repo, fakeSanitizer);
      await expect(svc.addComment('c1', 'u1', null, '')).rejects.toThrow('cannot be empty');
    });

    it('throws when body exceeds 2000 chars', async () => {
      const repo = makeRepo();
      const svc = new CommentService(repo, fakeSanitizer);
      await expect(svc.addComment('c1', 'u1', null, 'a'.repeat(2001))).rejects.toThrow('exceeds 2000');
    });

    it('throws CommentDepthExceededError when depth is at max', async () => {
      const repo = makeRepo({
        findById: vi.fn().mockResolvedValue(makeComment({ id: 'parent', contentId: 'c1' })),
        getDepth: vi.fn().mockResolvedValue(5),
      });
      const svc = new CommentService(repo, fakeSanitizer);
      await expect(svc.addComment('c1', 'u1', 'parent', 'reply')).rejects.toBeInstanceOf(CommentDepthExceededError);
    });

    it('throws when parent not found in same content', async () => {
      const repo = makeRepo({
        findById: vi.fn().mockResolvedValue(null),
      });
      const svc = new CommentService(repo, fakeSanitizer);
      await expect(svc.addComment('c1', 'u1', 'bad-parent', 'reply')).rejects.toThrow();
    });
  });

  describe('editComment', () => {
    it('edits body and sets editedAt', async () => {
      const repo = makeRepo();
      const svc = new CommentService(repo, fakeSanitizer);
      await svc.editComment('cm1', 'u1', 'updated');
      expect(repo.update).toHaveBeenCalledWith('cm1', expect.objectContaining({
        body: 'updated', sanitizedBody: '<p>updated</p>',
      }));
      const patch = (repo.update as ReturnType<typeof vi.fn>).mock.calls[0]![1];
      expect(patch.editedAt).toBeInstanceOf(Date);
    });

    it('throws CommentNotFoundError when comment missing', async () => {
      const repo = makeRepo({ findById: vi.fn().mockResolvedValue(null) });
      const svc = new CommentService(repo, fakeSanitizer);
      await expect(svc.editComment('nope', 'u1', 'x')).rejects.toBeInstanceOf(CommentNotFoundError);
    });

    it('throws CommentForbiddenError when not author', async () => {
      const repo = makeRepo({ findById: vi.fn().mockResolvedValue(makeComment({ authorId: 'u1' })) });
      const svc = new CommentService(repo, fakeSanitizer);
      await expect(svc.editComment('cm1', 'other', 'x')).rejects.toBeInstanceOf(CommentForbiddenError);
    });

    it('throws CommentAlreadyDeletedError when already deleted', async () => {
      const repo = makeRepo({ findById: vi.fn().mockResolvedValue(makeComment({ deletedAt: new Date() })) });
      const svc = new CommentService(repo, fakeSanitizer);
      await expect(svc.editComment('cm1', 'u1', 'x')).rejects.toBeInstanceOf(CommentAlreadyDeletedError);
    });
  });

  describe('deleteComment', () => {
    it('soft-deletes own comment', async () => {
      const repo = makeRepo();
      const svc = new CommentService(repo, fakeSanitizer);
      await svc.deleteComment('cm1', 'u1', 'REVIEWER');
      expect(repo.update).toHaveBeenCalledWith('cm1', expect.objectContaining({ body: '[deleted]', sanitizedBody: '[deleted]' }));
    });

    it('allows Admin to delete any comment', async () => {
      const repo = makeRepo({ findById: vi.fn().mockResolvedValue(makeComment({ authorId: 'u99' })) });
      const svc = new CommentService(repo, fakeSanitizer);
      await expect(svc.deleteComment('cm1', 'admin1', 'ADMIN')).resolves.toBeUndefined();
    });

    it('throws CommentForbiddenError for non-author non-admin', async () => {
      const repo = makeRepo({ findById: vi.fn().mockResolvedValue(makeComment({ authorId: 'u1' })) });
      const svc = new CommentService(repo, fakeSanitizer);
      await expect(svc.deleteComment('cm1', 'other', 'REVIEWER')).rejects.toBeInstanceOf(CommentForbiddenError);
    });

    it('is idempotent when already deleted', async () => {
      const repo = makeRepo({ findById: vi.fn().mockResolvedValue(makeComment({ deletedAt: new Date() })) });
      const svc = new CommentService(repo, fakeSanitizer);
      await expect(svc.deleteComment('cm1', 'u1', 'REVIEWER')).resolves.toBeUndefined();
      expect(repo.update).not.toHaveBeenCalled();
    });

    it('throws CommentNotFoundError when comment missing', async () => {
      const repo = makeRepo({ findById: vi.fn().mockResolvedValue(null) });
      const svc = new CommentService(repo, fakeSanitizer);
      await expect(svc.deleteComment('nope', 'u1', 'REVIEWER')).rejects.toBeInstanceOf(CommentNotFoundError);
    });
  });

  describe('listComments', () => {
    it('returns all comments including soft-deleted stubs', async () => {
      const repo = makeRepo({
        findByContent: vi.fn().mockResolvedValue([
          makeComment(),
          makeComment({ id: 'cm2', deletedAt: new Date(), sanitizedBody: '[deleted]' }),
        ]),
      });
      const svc = new CommentService(repo, fakeSanitizer);
      const result = await svc.listComments('c1');
      expect(result).toHaveLength(2);
    });
  });
});
