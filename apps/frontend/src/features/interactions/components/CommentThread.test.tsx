import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../../../shared/auth/auth-context.js';
import { CommentThread } from './CommentThread.js';
import type { Comment } from '../types.js';

function jwtFor(userId: string): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub: userId,
      email: `${userId}@example.com`,
      role: 'CREATOR',
      exp: Math.floor(Date.now() / 1000) + 3600,
    }),
  );
  return `${header}.${payload}.sig`;
}

function mkComment(overrides: Partial<Comment>): Comment {
  return {
    id: 'c1',
    contentId: 'content1',
    authorId: 'u1',
    parentId: null,
    body: 'hello',
    sanitizedBody: '<p>hello</p>',
    editedAt: null,
    deletedAt: null,
    createdAt: '2026-04-23T10:00:00Z',
    updatedAt: '2026-04-23T10:00:00Z',
    ...overrides,
  };
}

interface MockCall {
  match: (url: string, method: string) => boolean;
  response: { ok?: boolean; status?: number; data?: unknown };
}

function installFetchRouter(routes: MockCall[]) {
  const fn = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
    const method = (init?.method ?? 'GET').toUpperCase();
    const route = routes.find((r) => r.match(url, method));
    if (!route) {
      return Promise.resolve({
        ok: false,
        status: 500,
        text: async () => `no route for ${method} ${url}`,
        json: async () => ({ data: null }),
      });
    }
    return Promise.resolve({
      ok: route.response.ok ?? true,
      status: route.response.status ?? 200,
      text: async () => '',
      json: async () => ({ data: route.response.data }),
    });
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider>{ui}</AuthProvider>
    </QueryClientProvider>,
  );
}

describe('CommentThread', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('token', jwtFor('u1'));
  });
  afterEach(() => vi.restoreAllMocks());

  it('renders a nested thread from a flat API response', async () => {
    const comments: Comment[] = [
      mkComment({ id: 'a', body: 'root', sanitizedBody: '<p>root</p>' }),
      mkComment({
        id: 'a1',
        body: 'reply',
        sanitizedBody: '<p>reply</p>',
        parentId: 'a',
        createdAt: '2026-04-23T10:05:00Z',
      }),
    ];
    installFetchRouter([
      { match: (u, m) => m === 'GET' && u.includes('/comments'), response: { data: comments } },
    ]);

    wrap(<CommentThread contentId="content1" />);

    const rootArticle = await screen.findByTestId('comment-a');
    const replyArticle = await screen.findByTestId('comment-a1');
    expect(within(rootArticle).getByText('root')).toBeInTheDocument();
    expect(within(replyArticle).getByText('reply')).toBeInTheDocument();
    expect(rootArticle.contains(replyArticle)).toBe(true);
  });

  it('shows edit and delete controls only to the author', async () => {
    const comments: Comment[] = [
      mkComment({ id: 'mine', authorId: 'u1', body: 'mine', sanitizedBody: '<p>mine</p>' }),
      mkComment({
        id: 'theirs',
        authorId: 'u2',
        body: 'theirs',
        sanitizedBody: '<p>theirs</p>',
        createdAt: '2026-04-23T10:01:00Z',
      }),
    ];
    installFetchRouter([
      { match: (u, m) => m === 'GET' && u.includes('/comments'), response: { data: comments } },
    ]);

    wrap(<CommentThread contentId="content1" />);

    const mine = await screen.findByTestId('comment-mine');
    const theirs = await screen.findByTestId('comment-theirs');

    expect(within(mine).getByRole('button', { name: /edit/i })).toBeInTheDocument();
    expect(within(mine).getByRole('button', { name: /delete/i })).toBeInTheDocument();
    expect(within(theirs).queryByRole('button', { name: /edit/i })).toBeNull();
    expect(within(theirs).queryByRole('button', { name: /delete/i })).toBeNull();
  });

  it('posts a new top-level comment and shows it after refetch', async () => {
    const seed: Comment[] = [];
    const posted = mkComment({ id: 'new', body: 'fresh', sanitizedBody: '<p>fresh</p>' });
    let getCalls = 0;

    installFetchRouter([
      {
        match: (u, m) => m === 'GET' && u.includes('/comments'),
        response: { data: [] },
      },
    ]);

    const fetchFn = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      const method = (init?.method ?? 'GET').toUpperCase();
      if (method === 'GET' && url.includes('/comments')) {
        getCalls += 1;
        return Promise.resolve({
          ok: true,
          status: 200,
          text: async () => '',
          json: async () => ({ data: getCalls === 1 ? seed : [posted] }),
        });
      }
      if (method === 'POST' && url.includes('/comments')) {
        return Promise.resolve({
          ok: true,
          status: 201,
          text: async () => '',
          json: async () => ({ data: posted }),
        });
      }
      return Promise.resolve({
        ok: false,
        status: 500,
        text: async () => '',
        json: async () => ({ data: null }),
      });
    });
    vi.stubGlobal('fetch', fetchFn);

    wrap(<CommentThread contentId="content1" />);
    await screen.findByText(/No comments yet/i);

    const user = userEvent.setup();
    const textarea = screen.getByLabelText(/comment body/i);
    await user.type(textarea, 'fresh');
    await user.click(screen.getByRole('button', { name: /post comment/i }));

    await waitFor(() => expect(screen.queryByText(/No comments yet/i)).toBeNull());
    expect(await screen.findByText('fresh')).toBeInTheDocument();
  });

  it('renders a deleted comment as [deleted] without manage controls', async () => {
    const deleted: Comment = mkComment({
      id: 'gone',
      authorId: 'u1',
      body: '[deleted]',
      sanitizedBody: '[deleted]',
      deletedAt: '2026-04-23T11:00:00Z',
    });
    installFetchRouter([
      { match: (u, m) => m === 'GET' && u.includes('/comments'), response: { data: [deleted] } },
    ]);

    wrap(<CommentThread contentId="content1" />);

    const item = await screen.findByTestId('comment-gone');
    const authorSpan = within(item).getByText('[deleted]', { selector: 'span' });
    expect(authorSpan).toHaveClass('italic');
    expect(within(item).queryByRole('button', { name: /edit/i })).toBeNull();
    expect(within(item).queryByRole('button', { name: /delete/i })).toBeNull();
    expect(within(item).queryByRole('button', { name: /^reply$/i })).toBeNull();
  });
});
