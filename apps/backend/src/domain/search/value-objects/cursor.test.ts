import { describe, it, expect } from 'vitest';
import { Cursor } from './cursor.js';
import { InvalidCursorError } from '../errors/index.js';

const UUID = '11111111-2222-3333-4444-555555555555';
const PUB = new Date('2026-04-01T12:30:00.000Z');

describe('Cursor.encodeBrowse / decodeBrowse', () => {
  it('round-trips a browse cursor', () => {
    const enc = Cursor.encodeBrowse({ publishedAt: PUB, id: UUID });
    const dec = Cursor.decodeBrowse(enc);
    expect(dec.id).toBe(UUID);
    expect(dec.publishedAt.toISOString()).toBe(PUB.toISOString());
  });

  it('rejects a malformed browse cursor', () => {
    expect(() => Cursor.decodeBrowse('not-base64!')).toThrow(InvalidCursorError);
  });

  it('rejects a browse cursor with wrong part count', () => {
    const bad = Buffer.from('only-one-part', 'utf8').toString('base64url');
    expect(() => Cursor.decodeBrowse(bad)).toThrow(InvalidCursorError);
  });

  it('rejects a browse cursor with bad UUID', () => {
    const bad = Buffer.from(`${PUB.toISOString()}|not-a-uuid`, 'utf8').toString('base64url');
    expect(() => Cursor.decodeBrowse(bad)).toThrow(InvalidCursorError);
  });

  it('rejects a browse cursor with bad date', () => {
    const bad = Buffer.from(`not-a-date|${UUID}`, 'utf8').toString('base64url');
    expect(() => Cursor.decodeBrowse(bad)).toThrow(InvalidCursorError);
  });
});

describe('Cursor.encodeSearch / decodeSearch', () => {
  it('round-trips a search cursor', () => {
    const enc = Cursor.encodeSearch({ score: 0.123456, publishedAt: PUB, id: UUID });
    const dec = Cursor.decodeSearch(enc);
    expect(dec.id).toBe(UUID);
    expect(dec.score).toBeCloseTo(0.123456, 6);
    expect(dec.publishedAt.toISOString()).toBe(PUB.toISOString());
  });

  it('rejects a search cursor with wrong part count', () => {
    const bad = Buffer.from(`${PUB.toISOString()}|${UUID}`, 'utf8').toString('base64url');
    expect(() => Cursor.decodeSearch(bad)).toThrow(InvalidCursorError);
  });

  it('rejects a search cursor with non-numeric score', () => {
    const bad = Buffer.from(`abc|${PUB.toISOString()}|${UUID}`, 'utf8').toString('base64url');
    expect(() => Cursor.decodeSearch(bad)).toThrow(InvalidCursorError);
  });

  it('rejects a search cursor with bad UUID', () => {
    const bad = Buffer.from(`0.5|${PUB.toISOString()}|nope`, 'utf8').toString('base64url');
    expect(() => Cursor.decodeSearch(bad)).toThrow(InvalidCursorError);
  });
});
