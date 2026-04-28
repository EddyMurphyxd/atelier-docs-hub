import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Modal } from '../../shared/components/Modal';
import { useToast } from '../../shared/components/Toast';
import { listTeams } from '../admin/api';
import { createGrant, createLink, listGrants, lookupUserByEmail, revokeGrant, type LinkPreset } from './api';

interface Props {
  open: boolean;
  onClose: () => void;
  contentId: string;
}

const PRESETS: { value: LinkPreset; label: string }[] = [
  { value: '1h', label: '1 hour' },
  { value: '24h', label: '24 hours' },
  { value: '7d', label: '7 days' },
];

function formatExpiry(iso: string | null): string {
  if (!iso) return 'No expiry';
  return `Expires ${new Date(iso).toLocaleDateString()}`;
}

export function SharingPanel({ open, onClose, contentId }: Props) {
  const qc = useQueryClient();
  const { showToast } = useToast();

  const grantsQ = useQuery({
    queryKey: ['grants', contentId],
    queryFn: () => listGrants(contentId),
    enabled: open,
  });

  const teamsQ = useQuery({
    queryKey: ['admin', 'teams'],
    queryFn: () => listTeams(),
    enabled: open,
  });

  const [granteeType, setGranteeType] = useState<'USER' | 'TEAM'>('USER');
  const [granteeInput, setGranteeInput] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [linkPreset, setLinkPreset] = useState<LinkPreset>('24h');
  const [linkUrl, setLinkUrl] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmingRevoke, setConfirmingRevoke] = useState<string | null>(null);

  const teams = teamsQ.data?.items ?? [];

  const grantMut = useMutation({
    mutationFn: async () => {
      let resolvedId = granteeInput.trim();
      if (granteeType === 'USER' && resolvedId.includes('@')) {
        const user = await lookupUserByEmail(resolvedId);
        if (!user) throw new Error('User not found');
        resolvedId = user.id;
      }
      return createGrant(contentId, {
        granteeType,
        granteeId: resolvedId,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
      });
    },
    onSuccess: () => {
      setGranteeInput('');
      setExpiresAt('');
      setFeedback('Access granted.');
      qc.invalidateQueries({ queryKey: ['grants', contentId] });
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : 'Could not grant access.'),
  });

  const revokeMut = useMutation({
    mutationFn: (grantId: string) => revokeGrant(contentId, grantId),
    onSuccess: () => {
      setConfirmingRevoke(null);
      qc.invalidateQueries({ queryKey: ['grants', contentId] });
    },
  });

  const linkMut = useMutation({
    mutationFn: () => createLink(contentId, linkPreset),
    onSuccess: async (link) => {
      setLinkUrl(link.url);
      try {
        await navigator.clipboard.writeText(link.url);
        showToast('Link copied');
      } catch {
        // clipboard unavailable — user can use the Copy button
      }
    },
  });

  async function handleCopyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      showToast('Link copied');
    } catch {
      showToast(`Copy: ${url}`);
    }
  }

  const canGrant = granteeType === 'USER' ? granteeInput.trim().length > 0 : granteeInput.trim().length > 0;

  return (
    <Modal open={open} onClose={onClose} title="Share" sizeClass="max-w-xl">
      <div className="space-y-10 max-h-[70vh] overflow-y-auto pr-1">
        {/* Current access */}
        <section>
          <div className="label mb-3">Current access</div>
          {grantsQ.isLoading && <div className="text-sm text-ink-muted">Loading…</div>}
          {grantsQ.isSuccess && grantsQ.data.length === 0 && (
            <p className="text-sm text-ink-muted">Only you and your default teams have access.</p>
          )}
          <ul className="space-y-3">
            {grantsQ.data?.map((g) => (
              <li key={g.id} className="flex items-center justify-between border-b border-line pb-3">
                <div>
                  <div className="text-sm text-ink">
                    {g.granteeName ?? g.granteeId}{' '}
                    <span className="text-xs text-ink-faint">({g.granteeType.toLowerCase()})</span>
                  </div>
                  <div className="text-xs text-ink-muted">{formatExpiry(g.expiresAt)}</div>
                </div>
                {confirmingRevoke === g.id ? (
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-ink-muted">Revoke?</span>
                    <button
                      onClick={() => revokeMut.mutate(g.id)}
                      disabled={revokeMut.isPending}
                      className="text-terracotta font-medium hover:underline disabled:opacity-50"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => setConfirmingRevoke(null)}
                      className="text-ink-muted hover:text-ink"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmingRevoke(g.id)}
                    className="btn-danger"
                    disabled={revokeMut.isPending}
                  >
                    Revoke
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>

        {/* Grant access */}
        <section>
          <div className="label mb-3">Grant access</div>
          <div className="space-y-4">
            <div className="flex gap-2">
              {(['USER', 'TEAM'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => { setGranteeType(t); setGranteeInput(''); }}
                  className={`flex-1 py-2 text-sm rounded-md border transition-colors ${
                    granteeType === t
                      ? 'border-accent bg-accent-soft text-ink'
                      : 'border-line text-ink-muted hover:text-ink'
                  }`}
                >
                  {t === 'USER' ? 'Person' : 'Team'}
                </button>
              ))}
            </div>

            {granteeType === 'USER' ? (
              <input
                className="input"
                value={granteeInput}
                onChange={(e) => setGranteeInput(e.target.value)}
                placeholder="Email address"
                type="email"
              />
            ) : (
              <select
                className="input"
                value={granteeInput}
                onChange={(e) => setGranteeInput(e.target.value)}
              >
                <option value="">— select a team —</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
                {!teamsQ.isLoading && teams.length === 0 && (
                  <option disabled>No teams available</option>
                )}
              </select>
            )}

            <div>
              <label className="label block mb-2">Expires (optional)</label>
              <input
                type="date"
                className="input"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </div>
            <button
              type="button"
              onClick={() => grantMut.mutate()}
              disabled={!canGrant || grantMut.isPending}
              className="btn-primary w-full"
            >
              {grantMut.isPending ? 'Granting…' : 'Grant access'}
            </button>
            {feedback && <p className="text-xs text-ink-muted">{feedback}</p>}
          </div>
        </section>

        {/* Shareable link */}
        <section>
          <div className="label mb-3">Shareable link</div>
          <div className="flex gap-2 mb-4">
            {PRESETS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setLinkPreset(p.value)}
                className={`flex-1 py-2 text-xs rounded-md border transition-colors ${
                  linkPreset === p.value
                    ? 'border-accent bg-accent-soft text-ink'
                    : 'border-line text-ink-muted hover:text-ink'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => linkMut.mutate()}
            disabled={linkMut.isPending}
            className="btn-primary w-full"
          >
            {linkMut.isPending ? 'Generating…' : 'Generate link'}
          </button>
          {linkUrl && (
            <div className="mt-4 space-y-2">
              <div className="flex gap-2">
                <input className="input text-xs flex-1" readOnly value={linkUrl} />
                <button
                  type="button"
                  onClick={() => handleCopyLink(linkUrl)}
                  className="btn-ghost border border-line rounded-md px-3 text-sm whitespace-nowrap"
                >
                  Copy
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </Modal>
  );
}
