import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { APIKeysPage } from './APIKeysPage.js';

function makeKey(overrides = {}) {
  return {
    id: 'k1',
    label: 'My Key',
    prefix: 'acp_abcd',
    createdAt: '2026-04-01T00:00:00Z',
    lastUsedAt: null,
    revokedAt: null,
    ...overrides,
  };
}

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('APIKeysPage', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('renders key list from API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ data: [makeKey()] }),
      }),
    );
    wrap(<APIKeysPage />);
    expect(await screen.findByText('My Key')).toBeInTheDocument();
    expect(screen.getByText('acp_abcd')).toBeInTheDocument();
  });

  it('shows empty state when no keys', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ data: [] }),
      }),
    );
    wrap(<APIKeysPage />);
    expect(await screen.findByText(/No active keys/i)).toBeInTheDocument();
  });

  it('opens generate modal and validates empty label', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ data: [] }),
      }),
    );
    wrap(<APIKeysPage />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /generate key/i }));
    await user.click(screen.getByRole('button', { name: /^Generate$/i }));
    expect(screen.getByText(/Key name is required/i)).toBeInTheDocument();
  });

  it('shows GeneratedKeyModal after successful creation', async () => {
    const listRes = { ok: true, status: 200, json: async () => ({ data: [] }) };
    const createRes = {
      ok: true,
      status: 201,
      json: async () => ({
        data: {
          id: 'k2',
          label: 'New Key',
          prefix: 'acp_zzzz',
          createdAt: new Date().toISOString(),
          lastUsedAt: null,
          revokedAt: null,
          key: 'acp_zzzz_supersecretkey',
        },
      }),
    };
    vi.stubGlobal(
      'fetch',
      vi.fn()
        .mockResolvedValueOnce(listRes)
        .mockResolvedValueOnce(createRes)
        .mockResolvedValue(listRes),
    );
    wrap(<APIKeysPage />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /generate key/i }));
    await user.type(screen.getByPlaceholderText(/e\.g\./i), 'New Key');
    await user.click(screen.getByRole('button', { name: /^Generate$/i }));
    await waitFor(() =>
      expect(screen.getByText(/Your personal MCP URL/i)).toBeInTheDocument(),
    );
  });
});
