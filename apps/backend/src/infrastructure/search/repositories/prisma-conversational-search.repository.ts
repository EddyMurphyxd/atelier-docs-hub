import { Prisma } from '@ai-content/db';
import type { PrismaClient } from '@ai-content/db';
import type {
  IConversationalSearchRepository,
  ConversationalSearchInput,
  ConversationalSearchPage,
  ConversationalSearchHit,
  TextSearchInput,
} from '../../../domain/search/conversational/ports/conversational-search.repository.js';
import type { ExtractedFilters } from '../../../domain/search/conversational/ports/llm.port.js';

const TRGM_WEIGHT = 0.6;
const VECTOR_WEIGHT = 0.4;
const DEFAULT_LIMIT = 10;

interface HybridRow {
  id: string;
  title: string;
  kind: string;
  ownerId: string;
  publishedAt: Date | null;
  hybridScore: number;
}

interface TextRow {
  id: string;
  title: string;
  kind: string;
  ownerId: string;
  publishedAt: Date | null;
  score: number;
}

export class PrismaConversationalSearchRepository implements IConversationalSearchRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async hybridSearch(input: ConversationalSearchInput): Promise<ConversationalSearchPage> {
    const limit = clamp(input.limit ?? DEFAULT_LIMIT);
    const f = input.filters;
    const keywords = f.keywords.join(' ');
    const accessClause = buildAccessClause(input.identity.userId);

    const cursor = input.cursor ? decodeCursor(input.cursor) : null;
    const cursorClause = cursor
      ? Prisma.sql`AND (trgm_score + 0, c."id") < (${cursor.score}::float, ${cursor.contentId})`
      : Prisma.empty;

    const kindClause = f.contentType
      ? Prisma.sql`AND c."kind" = ${f.contentType}::"ContentKind"`
      : Prisma.empty;

    const authorClause = f.authorName
      ? Prisma.sql`AND c."ownerId" IN (SELECT u."id" FROM "User" u WHERE u."name" ILIKE ${'%' + f.authorName + '%'})`
      : Prisma.empty;

    const dateFromClause = f.dateRange?.from
      ? Prisma.sql`AND c."publishedAt" >= ${new Date(f.dateRange.from)}`
      : Prisma.empty;

    const dateToClause = f.dateRange?.to
      ? Prisma.sql`AND c."publishedAt" <= ${new Date(f.dateRange.to)}`
      : Prisma.empty;

    const rows = await this.prisma.$queryRaw<HybridRow[]>(Prisma.sql`
      WITH trgm_scored AS (
        SELECT
          c."id",
          c."title",
          c."kind"::text AS kind,
          c."ownerId"::text AS "ownerId",
          c."publishedAt",
          similarity(
            coalesce(c."title",'') || ' ' || coalesce(c."description",'') || ' ' || coalesce(immutable_array_to_string(c."tags",' '),''),
            ${keywords}
          ) AS trgm_score
        FROM "Content" c
        WHERE c."publishedAt" IS NOT NULL
          ${accessClause}
          ${kindClause}
          ${authorClause}
          ${dateFromClause}
          ${dateToClause}
          AND (${keywords} = '' OR similarity(
            coalesce(c."title",'') || ' ' || coalesce(c."description",'') || ' ' || coalesce(immutable_array_to_string(c."tags",' '),''),
            ${keywords}
          ) > 0.05)
      ),
      vector_scored AS (
        SELECT ce."contentId"::text AS content_id, 1 - (ce."embedding" <=> ${input.queryEmbedding ?? Prisma.empty}::vector) AS vector_score
        FROM "ContentEmbedding" ce
        WHERE ce."contentId" IN (SELECT "id" FROM trgm_scored)
      ),
      hybrid AS (
        SELECT
          t."id",
          t."title",
          t.kind,
          t."ownerId",
          t."publishedAt",
          (${TRGM_WEIGHT}::float * t.trgm_score + ${VECTOR_WEIGHT}::float * coalesce(v.vector_score, 0)) AS "hybridScore"
        FROM trgm_scored t
        LEFT JOIN vector_scored v ON v.content_id = t."id"::text
      )
      SELECT * FROM hybrid
      ${cursorClause}
      ORDER BY "hybridScore" DESC, id DESC
      LIMIT ${limit + 1}
    `);

    return toPage(rows as HybridRow[], limit, (r) => ({
      id: r.id,
      title: r.title,
      kind: r.kind,
      ownerId: r.ownerId,
      publishedAt: r.publishedAt,
      hybridScore: Number(r.hybridScore),
    }));
  }

  async textSearch(input: TextSearchInput): Promise<ConversationalSearchPage> {
    const limit = clamp(input.limit ?? DEFAULT_LIMIT);
    const accessClause = buildAccessClause(input.identity.userId);
    const cursor = input.cursor ? decodeCursor(input.cursor) : null;
    const cursorClause = cursor
      ? Prisma.sql`AND (similarity(c."title" || ' ' || coalesce(c."description",''), ${input.q}), c."id") < (${cursor.score}::float, ${cursor.contentId})`
      : Prisma.empty;

    const rows = await this.prisma.$queryRaw<TextRow[]>(Prisma.sql`
      SELECT
        c."id",
        c."title",
        c."kind"::text AS kind,
        c."ownerId"::text AS "ownerId",
        c."publishedAt",
        similarity(c."title" || ' ' || coalesce(c."description",''), ${input.q})::float AS score
      FROM "Content" c
      WHERE c."publishedAt" IS NOT NULL
        ${accessClause}
        AND similarity(c."title" || ' ' || coalesce(c."description",''), ${input.q}) > 0.05
        ${cursorClause}
      ORDER BY score DESC, c."id" DESC
      LIMIT ${limit + 1}
    `);

    return toPage(rows as TextRow[], limit, (r) => ({
      id: r.id,
      title: r.title,
      kind: r.kind,
      ownerId: r.ownerId,
      publishedAt: r.publishedAt,
      hybridScore: Number(r.score),
    }));
  }
}

interface BaseRow { id: string }

function toPage<T extends BaseRow>(
  rows: T[],
  limit: number,
  map: (r: T) => ConversationalSearchHit,
): ConversationalSearchPage {
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const items = page.map(map);
  const last = items[items.length - 1];
  const nextCursor = hasMore && last ? encodeCursor({ score: last.hybridScore, contentId: last.id }) : null;
  return { items, nextCursor };
}

function buildAccessClause(userId: string): Prisma.Sql {
  return Prisma.sql`AND (
    c."ownerId" = ${userId}
    OR EXISTS (
      SELECT 1 FROM "ContentGrant" g
      WHERE g."contentId" = c."id"
        AND g."revokedAt" IS NULL
        AND (g."expiresAt" IS NULL OR g."expiresAt" > NOW())
        AND (
          (g."granteeType" = 'USER'::"GranteeType" AND g."granteeId" = ${userId})
          OR (g."granteeType" = 'TEAM'::"GranteeType" AND g."granteeId" IN (
            SELECT tm."teamId" FROM "TeamMember" tm WHERE tm."userId" = ${userId}
          ))
        )
    )
  )`;
}

function clamp(n: number): number {
  return Math.min(Math.max(1, Math.floor(n)), 50);
}

interface CursorPayload { score: number; contentId: string }

function encodeCursor(p: CursorPayload): string {
  return Buffer.from(JSON.stringify(p)).toString('base64url');
}

function decodeCursor(s: string): CursorPayload {
  return JSON.parse(Buffer.from(s, 'base64url').toString('utf-8')) as CursorPayload;
}
