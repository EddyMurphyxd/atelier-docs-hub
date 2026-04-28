import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BriefAnalysisSection } from './BriefAnalysisSection';
import * as api from '../api';

vi.mock('../api');

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

describe('BriefAnalysisSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders nothing while query is loading', () => {
    vi.mocked(api.getAnalysis).mockReturnValue(new Promise(() => {}));
    const { container } = render(<BriefAnalysisSection contentId="c1" />, { wrapper });
    expect(container.firstChild).toBeNull();
  });

  it('renders unavailable message when status is unavailable', async () => {
    vi.mocked(api.getAnalysis).mockResolvedValue({ status: 'unavailable', result: null });
    render(<BriefAnalysisSection contentId="c1" />, { wrapper });
    expect(await screen.findByText(/No summary yet/i)).toBeTruthy();
  });

  it('shows spinner when status is pending', async () => {
    vi.mocked(api.getAnalysis).mockResolvedValue({ status: 'pending', result: null });
    render(<BriefAnalysisSection contentId="c1" />, { wrapper });
    expect(await screen.findByText(/Generating/i)).toBeTruthy();
  });

  it('shows spinner when status is processing', async () => {
    vi.mocked(api.getAnalysis).mockResolvedValue({ status: 'processing', result: null });
    render(<BriefAnalysisSection contentId="c1" />, { wrapper });
    expect(await screen.findByText(/Generating/i)).toBeTruthy();
  });

  it('shows graceful message when status is failed', async () => {
    vi.mocked(api.getAnalysis).mockResolvedValue({ status: 'failed', result: null });
    render(<BriefAnalysisSection contentId="c1" />, { wrapper });
    expect(await screen.findByText(/Summary unavailable/i)).toBeTruthy();
  });

  it('renders description, tags, and suggested title when complete', async () => {
    vi.mocked(api.getAnalysis).mockResolvedValue({
      status: 'complete',
      result: {
        description: 'A cat sitting on a mat.',
        tags: ['cat', 'animal'],
        suggestedTitle: 'Cat on Mat',
      },
    });
    render(<BriefAnalysisSection contentId="c1" />, { wrapper });
    expect(await screen.findByText('Cat on Mat')).toBeTruthy();
    expect(screen.getByText('A cat sitting on a mat.')).toBeTruthy();
    expect(screen.getByText('cat')).toBeTruthy();
    expect(screen.getByText('animal')).toBeTruthy();
  });
});
