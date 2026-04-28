import type { PrismaClient, Content } from '@ai-content/db';
import { Prisma, Role } from '@ai-content/db';
import type {
  BrowseInput,
  BrowseResult,
  ISearchRepository,
  SearchHit,
  SearchInput,
  SearchResult,
} from '../../../domain/search/ports/search.repository.js';
import type { SearchFilters } from '../../../domain/search/value-objects/search-filters.js';

const HAYSTACK = Prisma.sql`(
  coalesce(c."title", '') || ' ' ||
  coalesce(c."description", '') || ' ' ||
  coalesce(immutable_array_to_string(c."tags", ' '), '')
)`;

const SELECT_COLUMNS = Prisma.sql`
  c."id", c."title", c."description", c."tags", c."kind",
  c."s3Key", c."mimeType", c."sizeBytes", c."checksum",
  c."embeddingPending", c."visibility", c."ownerId",
  c."publishedAt", c."createdAt", c."updatedAt"
`;

interface ContentRow {
  id: string;
  title: string;
  description: string | null;
  tags: string[];
  kind: Content['kind'];
  s3Key: string;
  mimeType: string;
  sizeBytes: number;
  checksum: string;
  embeddingPending: boolean;
  visibility: Content['visibility'];
  ownerId: string;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface SearchRow extends ContentRow {
  score: number;
}

export class PrismaSearchRepository implements ISearchRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async browse(input: BrowseInput): Promise<BrowseResult> {
    const take = clampLimit(input.limit);
    const accessClause = buildAccessClause(input.identity);
    const filterClauses = buildFilterClauses(input.filters);
    const cursorClause = input.cursor
      ? Prisma.sql`AND (c."publishedAt", c."id") < (${input.cursor.publishedAt}, ${input.cursor.id})`
      : Prisma.empty;

    const query = Prisma.sql`
      SELECT ${SELECT_COLUMNS}
      FROM "Content" c
      WHERE c."publishedAt" IS NOT NULL
        ${accessClause}
        ${filterClauses}
        ${cursorClause}
      ORDER BY c."publishedAt" DESC, c."id" DESC
      LIMIT ${take + 1}
    `;

    const rows = await this.prisma.$queryRaw<ContentRow[]>(query);
    const hasMore = rows.length > take;
    const page = hasMore ? rows.slice(0, take) : rows;
    return { items: page.map(toContent), hasMore };
  }

  async search(input: SearchInput): Promise<SearchResult> {
    const take = clampLimit(input.limit);
    const q = input.q.value;
    const accessClause = buildAccessClause(input.identity);
    const filterClauses = buildFilterClauses(input.filters);
    const cursorClause = input.cursor
      ? Prisma.sql`AND (similarity(${HAYSTACK}, ${q}), c."publishedAt", c."id") < (${input.cursor.score}::float, ${input.cursor.publishedAt}, ${input.cursor.id})`
      : Prisma.empty;

    const query = Prisma.sql`
      SELECT ${SELECT_COLUMNS},
        similarity(${HAYSTACK}, ${q})::float AS score
      FROM "Content" c
      WHERE c."publishedAt" IS NOT NULL
        AND (
          similarity(${HAYSTACK}, ${q}) > 0.1
          OR c."title" ILIKE ${'%' + q + '%'}
          OR c."description" ILIKE ${'%' + q + '%'}
          OR ${q} ILIKE ANY(c."tags")
        )
        ${accessClause}
        ${filterClauses}
        ${cursorClause}
      ORDER BY score DESC, c."publishedAt" DESC, c."id" DESC
      LIMIT ${take + 1}
    `;

    const rows = await this.prisma.$queryRaw<SearchRow[]>(query);
    const hasMore = rows.length > take;
    const page = hasMore ? rows.slice(0, take) : rows;
    const items: SearchHit[] = page.map((r) => ({ ...toContent(r), score: Number(r.score) }));
    return { items, hasMore };
  }
}

function clampLimit(limit: number): number {
  return Math.min(Math.max(1, Math.floor(limit)), 100);
}

function buildAccessClause(identity: { userId: string; role: Role }): Prisma.Sql {
  if (identity.role === Role.ADMIN) return Prisma.empty;
  return Prisma.sql`AND (
    c."ownerId" = ${identity.userId}
    OR EXISTS (
      SELECT 1 FROM "ContentGrant" g
      WHERE g."contentId" = c."id"
        AND g."revokedAt" IS NULL
        AND (g."expiresAt" IS NULL OR g."expiresAt" > NOW())
        AND (
          (g."granteeType" = 'USER'::"GranteeType" AND g."granteeId" = ${identity.userId})
          OR (g."granteeType" = 'TEAM'::"GranteeType" AND g."granteeId" IN (
            SELECT tm."teamId" FROM "TeamMember" tm WHERE tm."userId" = ${identity.userId}
          ))
        )
    )
  )`;
}

function buildFilterClauses(f: SearchFilters): Prisma.Sql {
  const parts: Prisma.Sql[] = [];
  if (f.kind) parts.push(Prisma.sql`AND c."kind" = ${f.kind}::"ContentKind"`);
  if (f.ownerId) parts.push(Prisma.sql`AND c."ownerId" = ${f.ownerId}`);
  if (f.tags) parts.push(Prisma.sql`AND c."tags" && ${f.tags}::text[]`);
  if (f.publishedAfter) parts.push(Prisma.sql`AND c."publishedAt" >= ${f.publishedAfter}`);
  if (f.publishedBefore) parts.push(Prisma.sql`AND c."publishedAt" <= ${f.publishedBefore}`);
  if (parts.length === 0) return Prisma.empty;
  return Prisma.join(parts, ' ');
}

function toContent(row: ContentRow): Content {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    tags: row.tags,
    kind: row.kind,
    s3Key: row.s3Key,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    checksum: row.checksum,
    embeddingPending: row.embeddingPending,
    visibility: row.visibility,
    ownerId: row.ownerId,
    publishedAt: row.publishedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
