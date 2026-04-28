-- API keys for MCP server auth (bolt 006-mcp-server).
-- Raw keys are never stored; only a bcrypt hash + short human-readable prefix
-- (e.g. "acp_XXXX") for display and lookup narrowing.

CREATE TABLE "ApiKey" (
  "id"         TEXT NOT NULL,
  "userId"     TEXT NOT NULL,
  "label"      TEXT NOT NULL,
  "hash"       TEXT NOT NULL,
  "prefix"     TEXT NOT NULL,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastUsedAt" TIMESTAMP(3),
  "revokedAt"  TIMESTAMP(3),

  CONSTRAINT "ApiKey_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ApiKey_userId_idx" ON "ApiKey" ("userId");
CREATE INDEX "ApiKey_prefix_idx" ON "ApiKey" ("prefix");

ALTER TABLE "ApiKey"
  ADD CONSTRAINT "ApiKey_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
