import { describe, it, expect, vi } from 'vitest';
import { uploadContentTool } from '../src/tools/upload-content.js';
import { BackendError } from '../src/backend/client.js';
import type { ToolContext } from '../src/tools/types.js';

function makeCtx(): ToolContext {
  return {
    apiKey: 'test-key',
    frontendBaseUrl: 'http://frontend',
    backend: {
      uploadContent: vi.fn(),
      getAnalysis: vi.fn(),
      getContent: vi.fn(),
      browse: vi.fn(),
      search: vi.fn(),
      publishContent: vi.fn(),
      updateMetadata: vi.fn(),
      getToken: vi.fn(),
      invalidateToken: vi.fn(),
      call: vi.fn(),
    } as unknown as ToolContext['backend'],
  };
}

const VALID_BASE64 = Buffer.from('hello world').toString('base64');

describe('uploadContentTool', () => {
  it('returns success message with content ID on happy path', async () => {
    const ctx = makeCtx();
    vi.mocked(ctx.backend.uploadContent).mockResolvedValue({
      id: 'c123',
      title: 'test.txt',
      description: null,
      kind: 'TEXT',
      tags: [],
      ownerId: 'u1',
      visibility: 'TEAM',
      publishedAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const result = await uploadContentTool.handler(
      { filename: 'test.txt', content: VALID_BASE64, mimeType: 'text/plain', kind: 'TEXT' },
      ctx,
    ) as { content: Array<{ text: string }> };

    expect(result.content[0]!.text).toContain('c123');
    expect(result.content[0]!.text).toMatch(/uploaded successfully/i);
    expect(result.content[0]!.text).toMatch(/AI analysis is in progress/i);
  });

  it('rejects payload exceeding 1.4 MB base64 length without calling backend', async () => {
    const ctx = makeCtx();
    const oversized = 'A'.repeat(1_400_001);

    const result = await uploadContentTool.handler(
      { filename: 'big.bin', content: oversized, mimeType: 'application/octet-stream', kind: 'DOCUMENT' },
      ctx,
    ) as { content: Array<{ text: string }> };

    expect(ctx.backend.uploadContent).not.toHaveBeenCalled();
    expect(result.content[0]!.text).toMatch(/too large/i);
  });

  it('returns descriptive error when backend returns 400', async () => {
    const ctx = makeCtx();
    vi.mocked(ctx.backend.uploadContent).mockRejectedValue(
      new BackendError(400, 'Bad Request', 'mimeType does not match kind'),
    );

    const result = await uploadContentTool.handler(
      { filename: 'doc.pdf', content: VALID_BASE64, mimeType: 'application/pdf', kind: 'DOCUMENT' },
      ctx,
    ) as { content: Array<{ text: string }> };

    expect(result.content[0]!.text).toMatch(/upload rejected/i);
  });

  it('returns generic error on network failure', async () => {
    const ctx = makeCtx();
    vi.mocked(ctx.backend.uploadContent).mockRejectedValue(new Error('ECONNREFUSED'));

    const result = await uploadContentTool.handler(
      { filename: 'test.txt', content: VALID_BASE64, mimeType: 'text/plain', kind: 'TEXT' },
      ctx,
    ) as { content: Array<{ text: string }> };

    expect(result.content[0]!.text).toMatch(/upload failed/i);
  });
});
