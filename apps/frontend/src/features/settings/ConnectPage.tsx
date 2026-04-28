import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../shared/components/PageHeader';
import { CenteredPage } from '../../shared/components/CenteredPage';
// import { copyToClipboard } from '../../shared/utils/clipboard';
import { useApiKeys } from './api-keys';

const MCP_SERVER_URL = (import.meta.env['VITE_MCP_SERVER_URL'] as string | undefined) ?? '';

export function ConnectPage() {
  const keysQ = useApiKeys();
  const [selectedId, setSelectedId] = useState<string>('');
  // const [copied, setCopied] = useState(false);

  const activeKeys = (keysQ.data ?? []).filter((k) => !k.revokedAt);

  const selectedKey = activeKeys.find((k) => k.id === selectedId);
  const mcpUrl = selectedKey ? `${MCP_SERVER_URL}/mcp/${selectedKey.prefix}…` : '';

  // const fullMcpUrl = selectedKey
  //   ? `${MCP_SERVER_URL}/mcp/[your-key-from-api-keys-page]`
  //   : '';

  // async function handleCopy() {
  //   if (!fullMcpUrl) return;
  //   await copyToClipboard(fullMcpUrl);
  //   setCopied(true);
  //   setTimeout(() => setCopied(false), 2000);
  // }

  return (
    <CenteredPage>
    <div className="py-8">
      <PageHeader
        eyebrow="Settings"
        title="Connect to Claude"
        description="Use your personal MCP URL to connect claude.ai to your Atelier library."
      />

      <div className="max-w-2xl space-y-8">
        {/* Steps */}
        <ol className="space-y-6 text-sm text-ink">
          <li className="flex gap-4">
            <span className="flex-shrink-0 w-7 h-7 rounded-full bg-accent text-canvas flex items-center justify-center font-semibold text-xs">
              1
            </span>
            <div>
              <p className="font-medium mb-1">Generate an API key</p>
              <p className="text-ink-muted">
                Go to{' '}
                <Link to="/settings/api-keys" className="underline hover:text-ink">
                  API Keys
                </Link>{' '}
                and generate a key. Copy the personal MCP URL shown — it is only displayed once.
              </p>
            </div>
          </li>

          <li className="flex gap-4">
            <span className="flex-shrink-0 w-7 h-7 rounded-full bg-accent text-canvas flex items-center justify-center font-semibold text-xs">
              2
            </span>
            <div>
              <p className="font-medium mb-1">Open claude.ai</p>
              <p className="text-ink-muted">
                In claude.ai, click your profile → <strong>Customize</strong> → <strong>Connectors</strong> →{' '}
                <strong>+</strong> → <strong>Add custom connector</strong>.
              </p>
            </div>
          </li>

          <li className="flex gap-4">
            <span className="flex-shrink-0 w-7 h-7 rounded-full bg-accent text-canvas flex items-center justify-center font-semibold text-xs">
              3
            </span>
            <div>
              <p className="font-medium mb-1">Paste your personal MCP URL</p>
              <p className="text-ink-muted mb-3">
                Select one of your active keys below to see the URL format, then paste your
                actual URL (copied from the API Keys page) into the connector dialog.
              </p>

              {keysQ.isLoading && (
                <p className="text-ink-muted text-xs">Loading keys…</p>
              )}

              {!keysQ.isLoading && activeKeys.length === 0 && (
                <p className="text-ink-muted text-xs">
                  No active keys.{' '}
                  <Link to="/settings/api-keys" className="underline hover:text-ink">
                    Generate one first.
                  </Link>
                </p>
              )}

              {activeKeys.length > 0 && (
                <div className="space-y-3">
                  <select
                    className="input max-w-xs"
                    value={selectedId}
                    onChange={(e) => setSelectedId(e.target.value)}
                  >
                    <option value="">— select a key —</option>
                    {activeKeys.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.label} ({k.prefix})
                      </option>
                    ))}
                  </select>

                  {selectedKey && (
                    <div className="bg-sand rounded-md px-4 py-3 font-mono text-xs text-ink break-all">
                      {mcpUrl}
                    </div>
                  )}

                  {selectedKey && (
                    <p className="text-xs text-ink-muted">
                      The URL above uses your key prefix for preview. The full URL (with
                      the complete key) is shown once on the API Keys page when you generate
                      the key.
                    </p>
                  )}
                </div>
              )}
            </div>
          </li>

          <li className="flex gap-4">
            <span className="flex-shrink-0 w-7 h-7 rounded-full bg-accent text-canvas flex items-center justify-center font-semibold text-xs">
              4
            </span>
            <div>
              <p className="font-medium mb-1">Click Add — you're done</p>
              <p className="text-ink-muted">
                Claude can now browse, search, and publish content in your Atelier library.
                Ask it to{' '}
                <em>"show me recent content"</em> or{' '}
                <em>"how do I connect to this server?"</em> to get started.
              </p>
            </div>
          </li>
        </ol>

        <div className="border-t border-line pt-6 space-y-3">
          {MCP_SERVER_URL.startsWith('http://') && (
            <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-3 py-2 space-y-1">
              <p>
                <strong>HTTPS required for claude.ai.</strong> The frontend bundle was built
                with a non-HTTPS MCP URL, so the snippets above won't work in claude.ai.
              </p>
              <p>
                Rebuild the frontend pointing at the public Cloudflare Worker proxy:{' '}
                <code className="font-mono">./infra/deploy.sh --frontend-only</code>.
              </p>
            </div>
          )}
          <p className="text-xs text-ink-muted">
            <strong>Note:</strong> This page targets claude.ai (web). Claude Desktop users
            need to configure{' '}
            <code className="font-mono">claude_desktop_config.json</code> manually — ask
            Claude to call the <code className="font-mono">get_connection_config</code> tool
            for the exact snippet.
          </p>
        </div>
      </div>
    </div>
    </CenteredPage>
  );
}
