import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConnectPage } from './ConnectPage.js';

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ConnectPage', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('renders step-by-step instructions', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ data: [] }),
      }),
    );
    wrap(<ConnectPage />);
    expect(await screen.findByText(/Generate an API key/i)).toBeInTheDocument();
    expect(screen.getByText(/Open claude\.ai/i)).toBeInTheDocument();
    expect(screen.getByText(/Paste your personal MCP URL/i)).toBeInTheDocument();
  });

  it('shows empty-key prompt when no keys exist', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ data: [] }),
      }),
    );
    wrap(<ConnectPage />);
    expect(await screen.findByText(/No active keys/i)).toBeInTheDocument();
  });

  it('shows key selector when keys are present', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            {
              id: 'k1',
              label: 'Desktop Key',
              prefix: 'acp_xxxx',
              createdAt: '2026-04-01T00:00:00Z',
              lastUsedAt: null,
              revokedAt: null,
            },
          ],
        }),
      }),
    );
    wrap(<ConnectPage />);
    expect(await screen.findByText('Desktop Key (acp_xxxx)')).toBeInTheDocument();
  });
});
