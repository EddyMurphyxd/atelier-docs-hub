-- Search indexes for the Search BC (bolt 005-search-service).
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS vector;

-- array_to_string(text[], text) is STABLE in Postgres, so it cannot be used
-- directly in an index expression. Wrap it in an IMMUTABLE SQL function —
-- joining a text[] with a constant separator has no locale/session dependency.
CREATE OR REPLACE FUNCTION immutable_array_to_string(text[], text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$ SELECT array_to_string($1, $2) $$;

-- Trigram GIN index over the concatenated searchable text of published content.
-- See ADR-002 for why pg_trgm over tsvector / external engines.
CREATE INDEX IF NOT EXISTS "content_search_trgm_idx"
ON "Content"
USING GIN (
  (
    coalesce("title", '') || ' ' ||
    coalesce("description", '') || ' ' ||
    coalesce(immutable_array_to_string("tags", ' '), '')
  ) gin_trgm_ops
)
WHERE "publishedAt" IS NOT NULL;

-- Keyset pagination index — order matches the browse ORDER BY exactly.
CREATE INDEX IF NOT EXISTS "content_published_keyset_idx"
ON "Content" ("publishedAt" DESC, "id" DESC)
WHERE "publishedAt" IS NOT NULL;

-- Tag-overlap index for the `tags && $1` filter in browse and search.
CREATE INDEX IF NOT EXISTS "content_tags_gin_idx"
ON "Content" USING GIN ("tags");
