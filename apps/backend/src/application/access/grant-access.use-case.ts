import type { GranteeType } from '@ai-content/db';
import type { ContentGrantRepository, UpsertGrantData } from '../../domain/access/ports/content-grant.repository.js';
import type { ContentGrant } from '../../domain/access/entities/content-grant.js';
import type { Clock } from '../../domain/auth/ports/clock.js';
import { ValidationError } from '../../domain/access/errors/index.js';

export interface GrantAccessInput {
  contentId: string;
  granteeType: GranteeType;
  granteeId: string;
  grantedBy: string;
  expiresAt: Date | null;
}

export class GrantAccessUseCase {
  constructor(
    private readonly grants: ContentGrantRepository,
    private readonly clock: Clock,
  ) {}

  async execute(input: GrantAccessInput): Promise<ContentGrant> {
    if (input.expiresAt && input.expiresAt <= this.clock.now()) {
      throw new ValidationError('Expiry must be in the future');
    }
    const data: UpsertGrantData = {
      contentId: input.contentId,
      granteeType: input.granteeType,
      granteeId: input.granteeId,
      grantedBy: input.grantedBy,
      expiresAt: input.expiresAt,
    };
    return this.grants.upsert(data);
  }
}
