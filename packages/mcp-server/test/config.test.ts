import { describe, expect, it } from 'vitest';
import { loadConfigFromEnv } from '../src/config.js';

describe('loadConfigFromEnv', () => {
  it('defaults to stdio in dev and http in production', () => {
    expect(loadConfigFromEnv({}).transport).toBe('stdio');
    expect(loadConfigFromEnv({ NODE_ENV: 'production' }).transport).toBe('http');
  });

  it('respects explicit MCP_TRANSPORT', () => {
    expect(loadConfigFromEnv({ MCP_TRANSPORT: 'http' }).transport).toBe('http');
    expect(loadConfigFromEnv({ MCP_TRANSPORT: 'stdio' }).transport).toBe('stdio');
  });

  it('rejects invalid transport', () => {
    expect(() => loadConfigFromEnv({ MCP_TRANSPORT: 'sse' })).toThrow(/Invalid MCP_TRANSPORT/);
  });

  it('rejects invalid port', () => {
    expect(() => loadConfigFromEnv({ MCP_PORT: '70000' })).toThrow(/Invalid MCP_PORT/);
    expect(() => loadConfigFromEnv({ MCP_PORT: 'abc' })).toThrow(/Invalid MCP_PORT/);
  });

  it('parses rate-limit and body-cap overrides', () => {
    const cfg = loadConfigFromEnv({
      MCP_MAX_BODY_BYTES: '2048',
      MCP_RATE_LIMIT_CAPACITY: '10',
      MCP_RATE_LIMIT_REFILL_PER_SECOND: '2',
    });
    expect(cfg.maxBodyBytes).toBe(2048);
    expect(cfg.rateLimit).toEqual({ capacity: 10, refillPerSecond: 2 });
  });
});
