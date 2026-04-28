import { useState } from 'react';
import { PageHeader } from '../../shared/components/PageHeader';
import { Modal } from '../../shared/components/Modal';
import { CenteredPage } from '../../shared/components/CenteredPage';
import { GeneratedKeyModal } from './GeneratedKeyModal';
import { useApiKeys, useCreateApiKey, useRevokeApiKey, type CreatedApiKey } from './api-keys';

export function APIKeysPage() {
  const keysQ = useApiKeys();
  const createMut = useCreateApiKey();
  const revokeMut = useRevokeApiKey();

  const [createOpen, setCreateOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [labelError, setLabelError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedApiKey | null>(null);
  const [revokeId, setRevokeId] = useState<string | null>(null);

  const activeKeys = (keysQ.data ?? []).filter((k) => !k.revokedAt);

  function openCreate() {
    setLabel('');
    setLabelError(null);
    setCreateOpen(true);
  }

  async function handleCreate() {
    if (!label.trim()) {
      setLabelError('Key name is required.');
      return;
    }
    const result = await createMut.mutateAsync(label.trim());
    setCreateOpen(false);
    setCreated(result);
  }

  async function handleRevoke() {
    if (!revokeId) return;
    await revokeMut.mutateAsync(revokeId);
    setRevokeId(null);
  }

  return (
    <CenteredPage>
    <div className="py-8">
      <PageHeader
        eyebrow="Settings"
        title="API Keys"
        description="Personal API keys for connecting MCP clients to Atelier."
        actions={
          <button onClick={openCreate} className="btn-primary">
            Generate key
          </button>
        }
      />

      {keysQ.isError && (
        <p className="text-sm text-terracotta mb-4">Could not load keys.</p>
      )}

      <div className="bg-surface rounded-lg shadow-soft overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left">
              <th className="label py-4 px-6 font-medium">Name</th>
              <th className="label py-4 px-6 font-medium">Prefix</th>
              <th className="label py-4 px-6 font-medium">Created</th>
              <th className="label py-4 px-6 font-medium">Last used</th>
              <th className="label py-4 px-6 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {activeKeys.map((k) => (
              <tr key={k.id} className="border-t border-line hover:bg-sand/40 transition-colors">
                <td className="py-4 px-6 text-ink">{k.label}</td>
                <td className="py-4 px-6 font-mono text-ink-muted">{k.prefix}</td>
                <td className="py-4 px-6 text-ink-muted">
                  {new Date(k.createdAt).toLocaleDateString()}
                </td>
                <td className="py-4 px-6 text-ink-muted">
                  {k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleDateString() : '—'}
                </td>
                <td className="py-4 px-6 text-right">
                  <button
                    onClick={() => setRevokeId(k.id)}
                    className="btn-danger"
                    disabled={revokeMut.isPending}
                  >
                    Revoke
                  </button>
                </td>
              </tr>
            ))}
            {activeKeys.length === 0 && !keysQ.isLoading && (
              <tr>
                <td colSpan={5} className="text-center text-ink-muted py-12">
                  No active keys. Generate one to connect Claude.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Create key modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Generate API key"
        footer={
          <>
            <button onClick={() => setCreateOpen(false)} className="btn-ghost">
              Cancel
            </button>
            <button
              onClick={handleCreate}
              disabled={createMut.isPending}
              className="btn-primary"
            >
              {createMut.isPending ? 'Generating…' : 'Generate'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="label block mb-2">Key name</label>
            <input
              className="input"
              placeholder="e.g. My Claude Desktop"
              value={label}
              onChange={(e) => {
                setLabel(e.target.value);
                setLabelError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreate();
              }}
            />
            {labelError && <p className="text-xs text-terracotta mt-1">{labelError}</p>}
          </div>
          {createMut.isError && (
            <p className="text-sm text-terracotta">
              {createMut.error instanceof Error ? createMut.error.message : 'Could not generate key.'}
            </p>
          )}
        </div>
      </Modal>

      {/* Revoke confirmation modal */}
      <Modal
        open={revokeId !== null}
        onClose={() => setRevokeId(null)}
        title="Revoke key?"
        footer={
          <>
            <button onClick={() => setRevokeId(null)} className="btn-ghost">
              Cancel
            </button>
            <button
              onClick={handleRevoke}
              disabled={revokeMut.isPending}
              className="btn-danger"
            >
              {revokeMut.isPending ? 'Revoking…' : 'Revoke'}
            </button>
          </>
        }
      >
        <p className="text-sm text-ink-muted">
          Any MCP client using this key will stop working immediately. This cannot be undone.
        </p>
      </Modal>

      {/* One-time key display */}
      <GeneratedKeyModal created={created} onClose={() => setCreated(null)} />
    </div>
    </CenteredPage>
  );
}
