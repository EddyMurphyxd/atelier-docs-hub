import { describe, it, expect, vi, beforeEach } from 'vitest';
import { describeContentTool } from '../src/tools/describe-content.js';
import { BackendError } from '../src/backend/client.js';
import type { ToolContext } from '../src/tools/types.js';

function makeCtx(overrides?: Partial<ToolContext['backend']>): ToolContext {
  return {
    apiKey: 'test-key',
    frontendBaseUrl: 'http://frontend',
    backend: {
      getAnalysis: vi.fn(),
      getContent: vi.fn(),
      browse: vi.fn(),
      search: vi.fn(),
      publishContent: vi.fn(),
      updateMetadata: vi.fn(),
      uploadContent: vi.fn(),
      getToken: vi.fn(),
      invalidateToken: vi.fn(),
      call: vi.fn(),
      ...overrides,
    } as unknown as ToolContext['backend'],
  };
}

describe('describeContentTool', () => {
  it('returns formatted prose when analysis is complete', async () => {
    const ctx = makeCtx();
    vi.mocked(ctx.backend.getAnalysis).mockResolvedValue({
      status: 'complete',
      result: {
        description: 'A cat on a mat.',
        tags: ['cat', 'animal'],
        suggestedTitle: 'Cat on Mat',
      },
    });

    const result = await describeContentTool.handler({ id: 'c1' }, ctx) as { content: Array<{ text: string }> };
    expect(result.content[0]!.text).toContain('Cat on Mat');
    expect(result.content[0]!.text).toContain('A cat on a mat.');
    expect(result.content[0]!.text).toContain('cat, animal');
  });

  it('returns in-progress message when status is pending', async () => {
    const ctx = makeCtx();
    vi.mocked(ctx.backend.getAnalysis).mockResolvedValue({ status: 'pending', result: null });

    const result = await describeContentTool.handler({ id: 'c1' }, ctx) as { content: Array<{ text: string }> };
    expect(result.content[0]!.text).toMatch(/in progress/i);
  });

  it('returns in-progress message when status is processing', async () => {
    const ctx = makeCtx();
    vi.mocked(ctx.backend.getAnalysis).mockResolvedValue({ status: 'processing', result: null });

    const result = await describeContentTool.handler({ id: 'c1' }, ctx) as { content: Array<{ text: string }> };
    expect(result.content[0]!.text).toMatch(/in progress/i);
  });

  it('returns unavailable message when status is failed', async () => {
    const ctx = makeCtx();
    vi.mocked(ctx.backend.getAnalysis).mockResolvedValue({ status: 'failed', result: null });

    const result = await describeContentTool.handler({ id: 'c1' }, ctx) as { content: Array<{ text: string }> };
    expect(result.content[0]!.text).toMatch(/not available/i);
  });

  it('returns unavailable message when status is unavailable', async () => {
    const ctx = makeCtx();
    vi.mocked(ctx.backend.getAnalysis).mockResolvedValue({ status: 'unavailable', result: null });

    const result = await describeContentTool.handler({ id: 'c1' }, ctx) as { content: Array<{ text: string }> };
    expect(result.content[0]!.text).toMatch(/not available/i);
  });

  it('returns access error on 403', async () => {
    const ctx = makeCtx();
    vi.mocked(ctx.backend.getAnalysis).mockRejectedValue(new BackendError(403, 'Forbidden'));

    const result = await describeContentTool.handler({ id: 'c1' }, ctx) as { content: Array<{ text: string }> };
    expect(result.content[0]!.text).toMatch(/do not have access/i);
  });

  it('returns generic error on network failure', async () => {
    const ctx = makeCtx();
    vi.mocked(ctx.backend.getAnalysis).mockRejectedValue(new Error('ECONNREFUSED'));

    const result = await describeContentTool.handler({ id: 'c1' }, ctx) as { content: Array<{ text: string }> };
    expect(result.content[0]!.text).toMatch(/unable to retrieve/i);
  });
});
