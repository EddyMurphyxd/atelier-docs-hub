import { useState } from 'react';
import { Modal } from '../../shared/components/Modal';
import { copyToClipboard } from '../../shared/utils/clipboard';
import type { CreatedApiKey } from './api-keys';

const MCP_SERVER_URL = (import.meta.env['VITE_MCP_SERVER_URL'] as string | undefined) ?? '';

interface Props {
  created: CreatedApiKey | null;
  onClose: () => void;
}

export function GeneratedKeyModal({ created, onClose }: Props) {
  const [copied, setCopied] = useState(false);

  const mcpUrl = created ? `${MCP_SERVER_URL}/${created.key}` : '';

  async function handleCopy() {
    if (!mcpUrl) return;
    await copyToClipboard(mcpUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Modal
      open={created !== null}
      onClose={onClose}
      title="Your personal MCP URL"
      footer={
        <button onClick={onClose} className="btn-primary">
          Done
        </button>
      }
    >
      <p className="text-sm text-ink-muted mb-4">
        Copy this URL now — it won't be shown again. Paste it into claude.ai under
        Customize → Connectors → + → Add custom connector.
      </p>

      <div className="bg-sand rounded-md px-4 py-3 font-mono text-xs text-ink break-all mb-4">
        {mcpUrl}
      </div>

      <button onClick={handleCopy} className="btn-primary w-full">
        {copied ? 'Copied!' : 'Copy MCP URL'}
      </button>

      <p className="text-xs text-ink-muted mt-4">
        Key label: <span className="font-medium text-ink">{created?.label}</span> &nbsp;·&nbsp;
        Prefix: <span className="font-medium text-ink">{created?.prefix}</span>
      </p>
    </Modal>
  );
}
