import { ContentKind } from '@ai-content/db';
import { InvalidSearchQueryError } from '../errors/index.js';

const CONTENT_KINDS: ContentKind[] = ['IMAGE', 'DOCUMENT', 'CODE', 'TEXT', 'MARKDOWN'];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface SearchFiltersInput {
  kind?: string | null;
  ownerId?: string | null;
  tags?: string | string[] | null;
  publishedAfter?: string | null;
  publishedBefore?: string | null;
}

export class SearchFilters {
  private constructor(
    public readonly kind: ContentKind | null,
    public readonly ownerId: string | null,
    public readonly tags: string[] | null,
    public readonly publishedAfter: Date | null,
    public readonly publishedBefore: Date | null,
  ) {}

  static parse(raw: SearchFiltersInput): SearchFilters {
    const kind = parseKind(raw.kind);
    const ownerId = parseOwnerId(raw.ownerId);
    const tags = parseTags(raw.tags);
    const publishedAfter = parseDate(raw.publishedAfter, 'publishedAfter');
    const publishedBefore = parseDate(raw.publishedBefore, 'publishedBefore');

    if (publishedAfter && publishedBefore && publishedAfter > publishedBefore) {
      throw new InvalidSearchQueryError('publishedAfter must be before publishedBefore');
    }

    return new SearchFilters(kind, ownerId, tags, publishedAfter, publishedBefore);
  }
}

function parseKind(raw: string | null | undefined): ContentKind | null {
  if (raw === undefined || raw === null || raw === '') return null;
  if (!CONTENT_KINDS.includes(raw as ContentKind)) {
    throw new InvalidSearchQueryError(`kind must be one of: ${CONTENT_KINDS.join(', ')}`);
  }
  return raw as ContentKind;
}

function parseOwnerId(raw: string | null | undefined): string | null {
  if (raw === undefined || raw === null || raw === '') return null;
  if (!UUID_RE.test(raw)) {
    throw new InvalidSearchQueryError('ownerId must be a UUID');
  }
  return raw;
}

function parseTags(raw: string | string[] | null | undefined): string[] | null {
  if (raw === undefined || raw === null || raw === '') return null;
  const list = Array.isArray(raw) ? raw : raw.split(',');
  const cleaned = list.map((t) => t.trim()).filter(Boolean);
  if (cleaned.length === 0) return null;
  if (cleaned.length > 10) {
    throw new InvalidSearchQueryError('tags must contain at most 10 entries');
  }
  for (const t of cleaned) {
    if (t.length > 50) {
      throw new InvalidSearchQueryError('each tag must be at most 50 characters');
    }
  }
  return cleaned;
}

function parseDate(raw: string | null | undefined, field: string): Date | null {
  if (raw === undefined || raw === null || raw === '') return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) {
    throw new InvalidSearchQueryError(`${field} must be a valid ISO 8601 timestamp`);
  }
  return d;
}
