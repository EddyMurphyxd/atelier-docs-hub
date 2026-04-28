import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { beforeEach, describe, it, expect } from 'vitest';

import {
  generateBinaryFixtures,
  PNG_1X1,
  PDF_MINIMAL,
  writeIfMissing,
} from './generate-binary-fixtures.js';

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'fixtures-test-'));
});

describe('writeIfMissing', () => {
  it('should write the file when it does not exist', () => {
    const target = join(dir, 'a.bin');
    const result = writeIfMissing(target, Uint8Array.from([1, 2, 3]));
    expect(result.written).toBe(true);
    expect(readFileSync(target)).toEqual(Buffer.from([1, 2, 3]));
  });

  it('should not overwrite an existing file', () => {
    const target = join(dir, 'b.bin');
    writeFileSync(target, Buffer.from([9, 9, 9]));
    const result = writeIfMissing(target, Uint8Array.from([1, 2, 3]));
    expect(result.written).toBe(false);
    expect(readFileSync(target)).toEqual(Buffer.from([9, 9, 9]));
  });
});

describe('generateBinaryFixtures', () => {
  it('should write both PNG and PDF when neither exists', () => {
    const results = generateBinaryFixtures(dir);
    expect(results.map((r) => r.written)).toEqual([true, true]);
    expect(readFileSync(join(dir, 'sample.png'))).toEqual(Buffer.from(PNG_1X1));
    expect(readFileSync(join(dir, 'sample.pdf'))).toEqual(Buffer.from(PDF_MINIMAL));
  });

  it('should be idempotent — second call writes nothing', () => {
    generateBinaryFixtures(dir);
    const results = generateBinaryFixtures(dir);
    expect(results.map((r) => r.written)).toEqual([false, false]);
  });
});

describe('PNG_1X1 fixture', () => {
  it('should start with the PNG magic bytes', () => {
    expect(Array.from(PNG_1X1.slice(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  });

  it('should end with the IEND chunk', () => {
    const tail = Array.from(PNG_1X1.slice(PNG_1X1.length - 8));
    expect(tail).toEqual([0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);
  });
});

describe('PDF_MINIMAL fixture', () => {
  it('should start with the PDF version header', () => {
    const header = new TextDecoder().decode(PDF_MINIMAL.slice(0, 8));
    expect(header).toBe('%PDF-1.4');
  });

  it('should end with %%EOF', () => {
    const text = new TextDecoder().decode(PDF_MINIMAL);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
  });
});
