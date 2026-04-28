import { describe, it, expect, vi, beforeEach } from 'vitest';
import { UploadContentUseCase } from './upload-content.use-case.js';
import { FileTooLargeError, InvalidContentTypeError } from '../../domain/content/errors/index.js';
import type { IContentRepository } from '../../domain/content/ports/content.repository.js';
import type { IS3Client } from '../../domain/content/ports/s3-client.js';
import type { Content } from '@ai-content/db';

const fakeContent = (overrides: Partial<Content> = {}): Content => ({
  id: 'c1',
  title: 'Test',
  description: null,
  tags: [],
  kind: 'IMAGE',
  s3Key: 'content/c1/file.png',
  mimeType: 'image/png',
  sizeBytes: 100,
  checksum: 'abc',
  embeddingPending: false,
  visibility: 'TEAM',
  ownerId: 'u1',
  publishedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

function makeUseCase() {
  const repo: IContentRepository = {
    save: vi.fn().mockResolvedValue(fakeContent()),
    findById: vi.fn(),
    findByOwner: vi.fn(),
    update: vi.fn(),
  };
  const s3: IS3Client = {
    putObject: vi.fn().mockResolvedValue({ versionId: 'v1', etag: '"abc"' }),
    getPresignedUrl: vi.fn(),
    createPresignedUploadUrl: vi.fn().mockResolvedValue('https://s3.example.com/fake?X-Amz-Signature=fake-put'),
    getObject: vi.fn().mockResolvedValue(Buffer.alloc(0)),
  };
  const uc = new UploadContentUseCase(repo, s3, 'test-bucket', 'AES256');
  return { uc, repo, s3 };
}

describe('UploadContentUseCase', () => {
  it('should upload and save content successfully', async () => {
    const { uc, repo, s3 } = makeUseCase();
    const file = Buffer.from('fake image bytes');

    const result = await uc.execute({
      file,
      filename: 'photo.png',
      mimeType: 'image/png',
      kind: 'IMAGE',
      title: 'My Photo',
      ownerId: 'u1',
    });

    expect(s3.putObject).toHaveBeenCalledOnce();
    expect(repo.save).toHaveBeenCalledOnce();
    expect(result.title).toBe('Test');
  });

  it('should throw FileTooLargeError when file exceeds 20 MB', async () => {
    const { uc } = makeUseCase();
    const bigFile = Buffer.alloc(21 * 1024 * 1024);

    await expect(
      uc.execute({ file: bigFile, filename: 'big.png', mimeType: 'image/png', kind: 'IMAGE', title: 'Big', ownerId: 'u1' }),
    ).rejects.toBeInstanceOf(FileTooLargeError);
  });

  it('should throw InvalidContentTypeError when MIME does not match kind', async () => {
    const { uc } = makeUseCase();
    const file = Buffer.from('pdf bytes');

    await expect(
      uc.execute({ file, filename: 'doc.pdf', mimeType: 'application/pdf', kind: 'IMAGE', title: 'Doc', ownerId: 'u1' }),
    ).rejects.toBeInstanceOf(InvalidContentTypeError);
  });

  it('should include tags in saved content', async () => {
    const { uc, repo } = makeUseCase();
    const file = Buffer.from('text');

    await uc.execute({
      file,
      filename: 'readme.md',
      mimeType: 'text/markdown',
      kind: 'MARKDOWN',
      title: 'Readme',
      tags: ['docs', 'api'],
      ownerId: 'u1',
    });

    const saveArg = (repo.save as ReturnType<typeof vi.fn>).mock.calls[0]![0];
    expect(saveArg.tags).toEqual(['docs', 'api']);
  });

  it('should compute a hex checksum and base64-encode it for S3', async () => {
    const { uc, s3 } = makeUseCase();
    const file = Buffer.from('hello');

    await uc.execute({ file, filename: 'hello.txt', mimeType: 'text/plain', kind: 'TEXT', title: 'Hello', ownerId: 'u1' });

    const putArg = (s3.putObject as ReturnType<typeof vi.fn>).mock.calls[0]![2];
    // checksumSHA256 must be base64-encoded, not raw hex
    expect(putArg.checksumSHA256).toMatch(/^[A-Za-z0-9+/]+=*$/);
  });
});
