import { spawnSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { existsSync, readFileSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(here, '..');

export interface BootstrapPaths {
  root: string;
  envPath: string;
  envExamplePath: string;
  keysDir: string;
  privKey: string;
  pubKey: string;
}

export function defaultPaths(root: string = ROOT): BootstrapPaths {
  const keysDir = join(root, '.dev', 'keys');
  return {
    root,
    envPath: join(root, '.env'),
    envExamplePath: join(root, '.env.example'),
    keysDir,
    privKey: join(keysDir, 'private.pem'),
    pubKey: join(keysDir, 'public.pem'),
  };
}

export function parseEnvKeys(text: string): Set<string> {
  const keys = new Set<string>();
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq > 0) keys.add(line.slice(0, eq).trim());
  }
  return keys;
}

export interface EnsureEnvResult {
  created: boolean;
  missingKeys: string[];
}

export function ensureEnv(paths: BootstrapPaths = defaultPaths()): EnsureEnvResult {
  if (!existsSync(paths.envPath)) {
    if (!existsSync(paths.envExamplePath)) {
      throw new Error('.env.example missing — cannot bootstrap');
    }
    copyFileSync(paths.envExamplePath, paths.envPath);
    return { created: true, missingKeys: [] };
  }

  const present = parseEnvKeys(readFileSync(paths.envPath, 'utf8'));
  const expected = parseEnvKeys(readFileSync(paths.envExamplePath, 'utf8'));
  const missingKeys = [...expected].filter((k) => !present.has(k));
  return { created: false, missingKeys };
}

export interface EnsureKeysOptions {
  ci?: boolean;
}

export interface EnsureKeysResult {
  generated: boolean;
}

export function ensureKeys(
  paths: BootstrapPaths = defaultPaths(),
  opts: EnsureKeysOptions = {},
): EnsureKeysResult {
  if (existsSync(paths.privKey) && existsSync(paths.pubKey)) {
    return { generated: false };
  }
  const ci = opts.ci ?? process.env.CI === 'true';
  if (ci) {
    throw new Error(
      'CI=true detected and .dev/keys/{private,public}.pem missing. ' +
        'CI must inject keys via environment variables, not generate them.',
    );
  }
  mkdirSync(paths.keysDir, { recursive: true });
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  writeFileSync(paths.privKey, privateKey, { mode: 0o600 });
  writeFileSync(paths.pubKey, publicKey, { mode: 0o644 });
  return { generated: true };
}

export function ensureBinaryFixtures(root: string = ROOT): void {
  const result = spawnSync('node', ['--import', 'tsx', 'scripts/generate-binary-fixtures.ts'], {
    cwd: root,
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    throw new Error('Failed to generate binary fixtures');
  }
}

function isCli(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  return resolve(entry) === fileURLToPath(import.meta.url);
}

if (isCli()) {
  const paths = defaultPaths();
  const env = ensureEnv(paths);
  if (env.created) console.info('✓ Created .env from .env.example');
  if (env.missingKeys.length > 0) {
    console.warn(`⚠ .env missing keys: ${env.missingKeys.join(', ')} (see .env.example)`);
  }
  const keys = ensureKeys(paths);
  if (keys.generated) console.info(`✓ Generated RS256 keypair at ${paths.keysDir}`);
  ensureBinaryFixtures(ROOT);
  console.info('Bootstrap complete.');
}
