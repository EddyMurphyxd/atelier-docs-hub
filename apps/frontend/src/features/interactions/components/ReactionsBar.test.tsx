import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactionsBar } from './ReactionsBar.js';
import type { ReactionSummary } from '../types.js';

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

function summaryOf(counts: [number, number, number], userReaction: 'LOVE' | 'THUMBSUP' | 'QUESTION' | null): ReactionSummary {
  return {
    counts: [
      { emoji: 'LOVE', count: counts[0], userReacted: userReaction === 'LOVE' },
      { emoji: 'THUMBSUP', count: counts[1], userReacted: userReaction === 'THUMBSUP' },
      { emoji: 'QUESTION', count: counts[2], userReacted: userReaction === 'QUESTION' },
    ],
    userReaction,
  };
}

function mockFetchSequence(responses: Array<{ ok?: boolean; status?: number; data?: unknown; reject?: boolean }>) {
  let call = 0;
  const fn = vi.fn().mockImplementation(() => {
    const r = responses[Math.min(call, responses.length - 1)]!;
    call += 1;
    if (r.reject) return Promise.reject(new Error('network'));
    return Promise.resolve({
      ok: r.ok ?? true,
      status: r.status ?? 200,
      text: async () => '',
      json: async () => ({ data: r.data }),
    });
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

describe('ReactionsBar', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('renders counts from API and highlights the active reaction', async () => {
    mockFetchSequence([{ data: summaryOf([3, 1, 0], 'LOVE') }]);
    wrap(<ReactionsBar contentId="c1" />);

    const loveBtn = await screen.findByRole('button', { name: /Love it \(3\)/i });
    expect(loveBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('reaction-count-THUMBSUP')).toHaveTextContent('1');
    expect(screen.queryByTestId('reaction-count-QUESTION')).toBeNull();
  });

  it('optimistically increments on click before the server responds', async () => {
    mockFetchSequence([
      { data: summaryOf([0, 0, 0], null) },
      { data: summaryOf([1, 0, 0], 'LOVE') },
    ]);
    wrap(<ReactionsBar contentId="c1" />);

    const loveBtn = await screen.findByRole('button', { name: /Love it \(0\)/i });
    const user = userEvent.setup();
    await user.click(loveBtn);

    await waitFor(() => expect(screen.getByTestId('reaction-count-LOVE')).toHaveTextContent('1'));
    const pressed = await screen.findByRole('button', { name: /Love it \(1\)/i });
    expect(pressed).toHaveAttribute('aria-pressed', 'true');
  });

  it('rolls back optimistic update when the mutation fails', async () => {
    mockFetchSequence([
      { data: summaryOf([0, 0, 0], null) },
      { reject: true },
      { data: summaryOf([0, 0, 0], null) },
    ]);
    wrap(<ReactionsBar contentId="c1" />);

    const user = userEvent.setup();
    const loveBtn = await screen.findByRole('button', { name: /Love it \(0\)/i });
    await user.click(loveBtn);

    await waitFor(() =>
      expect(screen.queryByTestId('reaction-count-LOVE')).toBeNull(),
    );
    const rolledBack = screen.getByRole('button', { name: /Love it \(0\)/i });
    expect(rolledBack).toHaveAttribute('aria-pressed', 'false');
  });

  it('renders nothing when the API returns 403', async () => {
    mockFetchSequence([{ ok: false, status: 403, data: null }]);
    const { container } = wrap(<ReactionsBar contentId="c1" />);

    await waitFor(() => expect(container.firstChild).toBeNull());
  });
});
