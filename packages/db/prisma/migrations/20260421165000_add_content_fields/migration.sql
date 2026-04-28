-- Add checksum, embeddingPending, and tags to Content
ALTER TABLE "Content" ADD COLUMN "checksum" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Content" ADD COLUMN "embeddingPending" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Content" ADD COLUMN "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Remove placeholder default for checksum (new rows must supply it)
ALTER TABLE "Content" ALTER COLUMN "checksum" DROP DEFAULT;

CREATE INDEX "Content_embeddingPending_idx" ON "Content"("embeddingPending") WHERE "embeddingPending" = true;
