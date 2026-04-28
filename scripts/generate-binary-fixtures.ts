import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const DEFAULT_FIXTURES_DIR = resolve(here, '..', 'e2e', 'fixtures');

// Smallest possible 1x1 transparent PNG.
export const PNG_1X1 = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

// Minimal valid one-page PDF.
export const PDF_MINIMAL = new TextEncoder().encode(
  '%PDF-1.4\n' +
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n' +
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n' +
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 144 144] >> endobj\n' +
    'xref\n0 4\n' +
    '0000000000 65535 f \n' +
    '0000000010 00000 n \n' +
    '0000000060 00000 n \n' +
    '0000000110 00000 n \n' +
    'trailer << /Size 4 /Root 1 0 R >>\n' +
    'startxref\n170\n%%EOF\n',
);

export interface WriteResult {
  written: boolean;
  path: string;
}

export function writeIfMissing(path: string, bytes: Uint8Array): WriteResult {
  if (existsSync(path)) return { written: false, path };
  writeFileSync(path, bytes);
  return { written: true, path };
}

export function generateBinaryFixtures(fixturesDir: string = DEFAULT_FIXTURES_DIR): WriteResult[] {
  return [
    writeIfMissing(join(fixturesDir, 'sample.png'), PNG_1X1),
    writeIfMissing(join(fixturesDir, 'sample.pdf'), PDF_MINIMAL),
  ];
}

function isCli(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  return resolve(entry) === fileURLToPath(import.meta.url);
}

if (isCli()) {
  for (const r of generateBinaryFixtures()) {
    if (r.written) console.info(`✓ Generated fixture: ${r.path}`);
  }
}
