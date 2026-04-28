import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, it, expect } from 'vitest';

import { defaultPaths, ensureEnv, ensureKeys, parseEnvKeys, type BootstrapPaths } from './bootstrap.js';

function makeRoot(): string {
  return mkdtempSync(join(tmpdir(), 'bootstrap-test-'));
}

function pathsFor(root: string): BootstrapPaths {
  return defaultPaths(root);
}

const ENV_EXAMPLE = '# header\nDATABASE_URL=postgres://localhost\nJWT_ISSUER=local\n\nNODE_ENV=development\n';

describe('parseEnvKeys', () => {
  it('should extract keys, ignoring comments and blank lines', () => {
    const keys = parseEnvKeys(ENV_EXAMPLE);
    expect(keys).toEqual(new Set(['DATABASE_URL', 'JWT_ISSUER', 'NODE_ENV']));
  });

  it('should ignore lines without an `=`', () => {
    const keys = parseEnvKeys('JUST_A_LINE\nKEY=value');
    expect(keys).toEqual(new Set(['KEY']));
  });
});

describe('ensureEnv', () => {
  let root: string;
  let paths: BootstrapPaths;

  beforeEach(() => {
    root = makeRoot();
    paths = pathsFor(root);
  });

  it('should copy .env.example to .env when .env is missing', () => {
    writeFileSync(paths.envExamplePath, ENV_EXAMPLE);
    const result = ensureEnv(paths);
    expect(result.created).toBe(true);
    expect(result.missingKeys).toEqual([]);
    expect(readFileSync(paths.envPath, 'utf8')).toBe(ENV_EXAMPLE);
  });

  it('should be idempotent — second call does not recreate the file', () => {
    writeFileSync(paths.envExamplePath, ENV_EXAMPLE);
    ensureEnv(paths);
    const customised = ENV_EXAMPLE + 'CUSTOM=user-set\n';
    writeFileSync(paths.envPath, customised);
    const result = ensureEnv(paths);
    expect(result.created).toBe(false);
    expect(readFileSync(paths.envPath, 'utf8')).toBe(customised);
  });

  it('should report missing keys when .env is out of sync with .env.example', () => {
    writeFileSync(paths.envExamplePath, ENV_EXAMPLE);
    writeFileSync(paths.envPath, 'DATABASE_URL=postgres://localhost\n');
    const result = ensureEnv(paths);
    expect(result.created).toBe(false);
    expect(result.missingKeys.sort()).toEqual(['JWT_ISSUER', 'NODE_ENV']);
  });

  it('should throw when .env.example is missing', () => {
    expect(() => ensureEnv(paths)).toThrow(/\.env\.example missing/);
  });
});

describe('ensureKeys', () => {
  let root: string;
  let paths: BootstrapPaths;

  beforeEach(() => {
    root = makeRoot();
    paths = pathsFor(root);
  });

  it('should generate an RS256 keypair when keys are missing', () => {
    const result = ensureKeys(paths, { ci: false });
    expect(result.generated).toBe(true);
    expect(existsSync(paths.privKey)).toBe(true);
    expect(existsSync(paths.pubKey)).toBe(true);

    const priv = readFileSync(paths.privKey, 'utf8');
    const pub = readFileSync(paths.pubKey, 'utf8');
    expect(priv).toMatch(/-----BEGIN PRIVATE KEY-----/);
    expect(pub).toMatch(/-----BEGIN PUBLIC KEY-----/);
  });

  it('should be idempotent — second call does not regenerate keys', () => {
    ensureKeys(paths, { ci: false });
    const before = readFileSync(paths.privKey, 'utf8');
    const result = ensureKeys(paths, { ci: false });
    expect(result.generated).toBe(false);
    expect(readFileSync(paths.privKey, 'utf8')).toBe(before);
  });

  it('should write the private key with restrictive (0600) permissions', () => {
    if (process.platform === 'win32') return;
    ensureKeys(paths, { ci: false });
    const mode = statSync(paths.privKey).mode & 0o777;
    expect(mode).toBe(0o600);
  });

  it('should refuse to generate keys when ci=true', () => {
    expect(() => ensureKeys(paths, { ci: true })).toThrow(/CI=true/);
    expect(existsSync(paths.privKey)).toBe(false);
  });

  it('should not throw under ci=true if keys already exist', () => {
    mkdirSync(paths.keysDir, { recursive: true });
    writeFileSync(paths.privKey, 'pre-injected');
    writeFileSync(paths.pubKey, 'pre-injected');
    const result = ensureKeys(paths, { ci: true });
    expect(result.generated).toBe(false);
  });
});
