-- CreateEnum
CREATE TYPE "GranteeType" AS ENUM ('USER', 'TEAM');

-- CreateTable
CREATE TABLE "ContentGrant" (
    "id" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "granteeType" "GranteeType" NOT NULL,
    "granteeId" TEXT NOT NULL,
    "grantedBy" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContentGrant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShareableLink" (
    "id" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdBy" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShareableLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ContentGrant_contentId_granteeType_granteeId_key" ON "ContentGrant"("contentId", "granteeType", "granteeId");

-- CreateIndex
CREATE INDEX "ContentGrant_contentId_idx" ON "ContentGrant"("contentId");

-- CreateIndex
CREATE INDEX "ContentGrant_granteeId_idx" ON "ContentGrant"("granteeId");

-- CreateIndex
CREATE UNIQUE INDEX "ShareableLink_tokenHash_key" ON "ShareableLink"("tokenHash");

-- CreateIndex
CREATE INDEX "ShareableLink_contentId_idx" ON "ShareableLink"("contentId");
