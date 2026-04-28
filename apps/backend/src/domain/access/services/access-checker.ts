import type { PrismaClient, Role } from '@ai-content/db';
import type { CryptoService } from '../ports/crypto.port.js';

export interface IAccessChecker {
  canAccess(userId: string, contentId: string, role: Role, linkToken?: string): Promise<boolean>;
}

export class AccessChecker implements IAccessChecker {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly crypto: CryptoService,
  ) {}

  async canAccess(
    userId: string,
    contentId: string,
    role: Role,
    linkToken?: string,
  ): Promise<boolean> {
    if (role === 'ADMIN') return true;

    const tokenHash = linkToken ? this.crypto.sha256hex(linkToken) : null;
    const hasToken = tokenHash !== null;

    const rows = await this.prisma.$queryRaw<Array<{ exists: boolean }>>`
      SELECT EXISTS (
        SELECT 1 FROM (
          SELECT 1 FROM "Content"
          WHERE "id" = ${contentId} AND "ownerId" = ${userId}

          UNION ALL

          SELECT 1 FROM "ContentGrant"
          WHERE "contentId" = ${contentId}
            AND "granteeType" = 'USER'::"GranteeType"
            AND "granteeId" = ${userId}
            AND "revokedAt" IS NULL
            AND ("expiresAt" IS NULL OR "expiresAt" > NOW())

          UNION ALL

          SELECT 1 FROM "ContentGrant" cg
          JOIN "TeamMember" tm ON tm."teamId" = cg."granteeId"
          WHERE cg."contentId" = ${contentId}
            AND cg."granteeType" = 'TEAM'::"GranteeType"
            AND tm."userId" = ${userId}
            AND cg."revokedAt" IS NULL
            AND (cg."expiresAt" IS NULL OR cg."expiresAt" > NOW())

          UNION ALL

          SELECT 1 FROM "ShareableLink"
          WHERE ${hasToken}
            AND "contentId" = ${contentId}
            AND "tokenHash" = ${tokenHash ?? ''}
            AND "revokedAt" IS NULL
            AND "expiresAt" > NOW()
        ) q
      ) AS exists
    `;

    return rows[0]?.exists ?? false;
  }
}
