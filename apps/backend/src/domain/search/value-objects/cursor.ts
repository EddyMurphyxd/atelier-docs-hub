import { InvalidCursorError } from '../errors/index.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface BrowseCursor {
  publishedAt: Date;
  id: string;
}

export interface SearchCursor {
  score: number;
  publishedAt: Date;
  id: string;
}

export const Cursor = {
  encodeBrowse(c: BrowseCursor): string {
    return base64Encode(`${c.publishedAt.toISOString()}|${c.id}`);
  },
  decodeBrowse(raw: string): BrowseCursor {
    const parts = base64Decode(raw).split('|');
    if (parts.length !== 2) throw new InvalidCursorError();
    const [iso, id] = parts;
    if (!iso || !id) throw new InvalidCursorError();
    const d = new Date(iso);
    if (Number.isNaN(d.getTime()) || !UUID_RE.test(id)) {
      throw new InvalidCursorError();
    }
    return { publishedAt: d, id };
  },
  encodeSearch(c: SearchCursor): string {
    return base64Encode(`${c.score.toFixed(6)}|${c.publishedAt.toISOString()}|${c.id}`);
  },
  decodeSearch(raw: string): SearchCursor {
    const parts = base64Decode(raw).split('|');
    if (parts.length !== 3) throw new InvalidCursorError();
    const [scoreStr, iso, id] = parts;
    if (!scoreStr || !iso || !id) throw new InvalidCursorError();
    const score = Number.parseFloat(scoreStr);
    const d = new Date(iso);
    if (!Number.isFinite(score) || Number.isNaN(d.getTime()) || !UUID_RE.test(id)) {
      throw new InvalidCursorError();
    }
    return { score, publishedAt: d, id };
  },
};

function base64Encode(s: string): string {
  return Buffer.from(s, 'utf8').toString('base64url');
}

function base64Decode(s: string): string {
  try {
    return Buffer.from(s, 'base64url').toString('utf8');
  } catch {
    throw new InvalidCursorError();
  }
}
