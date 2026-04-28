import type { ApiKeyRepository } from '../../domain/api-key/ports/api-key-repository.js';
import { ApiKeyNotFoundError } from '../../domain/api-key/errors/index.js';
import { ForbiddenError } from '../../domain/access/errors/index.js';
import type { Clock } from '../../domain/auth/ports/clock.js';

export class RevokeApiKeyUseCase {
  constructor(
    private readonly keys: ApiKeyRepository,
    private readonly clock: Clock,
  ) {}

  async execute(id: string, requesterId: string): Promise<void> {
    const key = await this.keys.findById(id);
    if (!key) throw new ApiKeyNotFoundError(id);
    if (key.userId !== requesterId) throw new ForbiddenError('Cannot revoke another user\'s API key');
    if (key.revokedAt) return;
    await this.keys.revoke(id, this.clock.now());
  }
}
