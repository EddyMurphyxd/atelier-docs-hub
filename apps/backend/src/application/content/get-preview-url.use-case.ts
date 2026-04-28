import type { IS3Client } from '../../domain/content/ports/s3-client.js';
import type { IContentRepository } from '../../domain/content/ports/content.repository.js';
import type { IAccessChecker } from '../../domain/access/services/access-checker.js';
import { ContentNotFoundError } from '../../domain/content/errors/index.js';
import { AccessDeniedError } from '../../domain/access/errors/index.js';
import type { Identity } from '@ai-content/auth-shared';

const PRESIGN_TTL_SECONDS = Number(process.env.PRESIGN_TTL_SECONDS ?? 900);

export interface PreviewUrlResult {
  url: string;
  expiresAt: Date;
}

export class GetPreviewUrlUseCase {
  constructor(
    private readonly repo: IContentRepository,
    private readonly s3: IS3Client,
    private readonly checker: IAccessChecker,
  ) {}

  async execute(contentId: string, identity: Identity, linkToken?: string): Promise<PreviewUrlResult> {
    const content = await this.repo.findById(contentId);
    if (!content) throw new ContentNotFoundError(contentId);

    const allowed = await this.checker.canAccess(
      identity.userId,
      contentId,
      identity.role,
      linkToken,
    );
    if (!allowed) throw new AccessDeniedError();

    const url = await this.s3.getPresignedUrl(content.s3Key, PRESIGN_TTL_SECONDS);
    const expiresAt = new Date(Date.now() + PRESIGN_TTL_SECONDS * 1000);

    return { url, expiresAt };
  }
}
