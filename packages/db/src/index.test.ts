import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';

vi.mock('@prisma/client', () => {
  class PrismaClient {
    constructor(public readonly options: unknown) {}
  }
  return {
    PrismaClient,
    Role: {},
    ContentKind: {},
    Visibility: {},
  };
});

import { createPrisma } from './index.js';

const ORIGINAL_ENV = { ...process.env };

describe('createPrisma', () => {
  beforeEach(() => {
    delete process.env.DATABASE_URL;
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it('should throw when no DATABASE_URL or option is provided', () => {
    expect(() => createPrisma()).toThrow(/DATABASE_URL/);
  });

  it('should use DATABASE_URL from env when no option is given', () => {
    process.env.DATABASE_URL = 'postgresql://u:p@h:5432/db';
    const client = createPrisma() as unknown as { options: { datasources: { db: { url: string } } } };
    expect(client.options.datasources.db.url).toBe('postgresql://u:p@h:5432/db');
  });

  it('should append the schema query parameter when schema option is provided', () => {
    const client = createPrisma({
      databaseUrl: 'postgresql://u:p@h:5432/db',
      schema: 'scenario_abc',
    }) as unknown as { options: { datasources: { db: { url: string } } } };
    expect(client.options.datasources.db.url).toContain('schema=scenario_abc');
  });

  it('should overwrite any existing schema query parameter', () => {
    const client = createPrisma({
      databaseUrl: 'postgresql://u:p@h:5432/db?schema=public',
      schema: 'scenario_xyz',
    }) as unknown as { options: { datasources: { db: { url: string } } } };
    expect(client.options.datasources.db.url).toContain('schema=scenario_xyz');
    expect(client.options.datasources.db.url).not.toContain('schema=public');
  });

  it('should preserve the connection URL when no schema is provided', () => {
    const client = createPrisma({
      databaseUrl: 'postgresql://u:p@h:5432/db',
    }) as unknown as { options: { datasources: { db: { url: string } } } };
    expect(client.options.datasources.db.url).toBe('postgresql://u:p@h:5432/db');
  });
});
