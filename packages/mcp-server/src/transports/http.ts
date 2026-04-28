import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { buildServer } from '../server.js';
import type { BackendClient } from '../backend/client.js';
import { TokenBucketLimiter } from '../rate-limit/token-bucket.js';

export interface HttpTransportOptions {
  backend: BackendClient;
  frontendBaseUrl: string;
  port: number;
  maxBodyBytes: number;
  rateLimit: { capacity: number; refillPerSecond: number };
  serverInfo?: { name?: string; version?: string };
}

export interface HttpRunner {
  close(): Promise<void>;
  readonly address: { port: number };
}

export function startHttpTransport(opts: HttpTransportOptions): Promise<HttpRunner> {
  const limiter = new TokenBucketLimiter(opts.rateLimit);

  const server = createServer((req, res) => {
    handle(req, res, opts, limiter).catch((err) => {
      if (!res.headersSent) {
        writeJson(res, 500, { error: 'internal_error', detail: err instanceof Error ? err.message : String(err) });
      } else {
        res.end();
      }
    });
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(opts.port, () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : opts.port;
      resolve({
        address: { port },
        close: () => closeHttpServer(server),
      });
    });
  });
}

async function handle(
  req: IncomingMessage,
  res: ServerResponse,
  opts: HttpTransportOptions,
  limiter: TokenBucketLimiter,
): Promise<void> {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

  if (req.method === 'GET' && url.pathname === '/health') {
    writeJson(res, 200, { status: 'ok' });
    return;
  }

  if (req.method === 'GET' && (url.pathname === '/favicon.svg' || url.pathname === '/favicon.ico')) {
    res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400' });
    res.end(FAVICON_SVG);
    return;
  }

  // Accept /mcp and /mcp/<apiKey> (path-based key for claude.ai connector).
  const isMcpPath = url.pathname === '/mcp' || url.pathname.startsWith('/mcp/');
  if (!isMcpPath) {
    writeJson(res, 404, { error: 'not_found' });
    return;
  }

  if (req.method !== 'POST') {
    // Streamable HTTP spec also uses GET/DELETE for SSE sessions. We run stateless
    // (sessionIdGenerator: undefined), so only POST is meaningful.
    writeJson(res, 405, { error: 'method_not_allowed' });
    return;
  }

  const apiKey = readApiKey(req);
  if (!apiKey) {
    writeJson(res, 401, { error: 'missing_api_key', detail: 'Provide an API key via X-API-Key header or /mcp/<key> path' });
    return;
  }

  if (!limiter.tryAcquire(apiKey)) {
    writeJson(res, 429, { error: 'rate_limited' });
    return;
  }

  let body: unknown;
  try {
    body = await readJsonBody(req, opts.maxBodyBytes);
  } catch (err) {
    if (err instanceof BodyTooLargeError) {
      writeJson(res, 413, { error: 'payload_too_large', detail: `Max ${opts.maxBodyBytes} bytes` });
      return;
    }
    writeJson(res, 400, { error: 'invalid_body', detail: err instanceof Error ? err.message : 'bad body' });
    return;
  }

  // Per-request MCP server so each request carries its own apiKey in ToolContext.
  const mcp = buildServer({ backend: opts.backend, apiKey, frontendBaseUrl: opts.frontendBaseUrl, serverInfo: opts.serverInfo });
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  try {
    await mcp.connect(transport);
    await transport.handleRequest(req, res, body);
  } finally {
    // Release per-request resources; StreamableHTTP is stateless so nothing persists.
    await transport.close().catch(() => undefined);
    await mcp.close().catch(() => undefined);
  }
}

export function readApiKey(req: IncomingMessage): string | undefined {
  // Path-based key: /mcp/<key> — used by claude.ai custom connector (no header support).
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  const segments = url.pathname.split('/').filter(Boolean);
  if (segments[0] === 'mcp' && segments[1] && segments[1].length >= 8) {
    return segments[1];
  }
  const header = req.headers['x-api-key'];
  if (typeof header === 'string' && header.length > 0) return header;
  if (Array.isArray(header) && header[0]) return header[0];
  return undefined;
}

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <rect width="64" height="64" rx="12" fill="#F4EFE6"/>
  <g transform="translate(8 10)">
    <rect x="2" y="22" width="36" height="6" rx="1.5" fill="#C9B896" stroke="#2B2A28" stroke-width="1.5"/>
    <rect x="2" y="30" width="36" height="6" rx="1.5" fill="#C9B896" stroke="#2B2A28" stroke-width="1.5"/>
    <rect x="2" y="38" width="36" height="6" rx="1.5" fill="#C9B896" stroke="#2B2A28" stroke-width="1.5"/>
    <rect x="8" y="2" width="22" height="22" rx="2" fill="#FFFFFF" stroke="#2B2A28" stroke-width="1.8"/>
    <line x1="12" y1="8" x2="26" y2="8" stroke="#2B2A28" stroke-width="1.5" stroke-linecap="round"/>
    <line x1="12" y1="13" x2="26" y2="13" stroke="#2B2A28" stroke-width="1.5" stroke-linecap="round"/>
    <line x1="12" y1="18" x2="22" y2="18" stroke="#2B2A28" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M28 14 Q44 14 44 26 Q44 32 40 34 L42 40 L34 36 Q28 36 28 26" fill="#B7432A" stroke="#2B2A28" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="34" cy="26" r="1.5" fill="#FFFFFF"/>
    <circle cx="38" cy="26" r="1.5" fill="#FFFFFF"/>
  </g>
</svg>`;

class BodyTooLargeError extends Error {}

function readJsonBody(req: IncomingMessage, maxBytes: number): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let aborted = false;
    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      total += chunk.length;
      if (total > maxBytes) {
        // Stop buffering but keep the socket alive so the error response can be written.
        aborted = true;
        req.pause();
        reject(new BodyTooLargeError());
      } else {
        chunks.push(chunk);
      }
    });
    req.on('end', () => {
      if (aborted) return;
      if (chunks.length === 0) {
        resolve(undefined);
        return;
      }
      const raw = Buffer.concat(chunks).toString('utf8');
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', (err) => {
      if (!aborted) reject(err);
    });
  });
}

function writeJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function closeHttpServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}
