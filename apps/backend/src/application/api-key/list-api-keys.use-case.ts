import type { ApiKey } from '../../domain/api-key/entities/api-key.js';
import type { ApiKeyRepository } from '../../domain/api-key/ports/api-key-repository.js';

export class ListApiKeysUseCase {
  constructor(private readonly keys: ApiKeyRepository) {}

  execute(userId: string): Promise<ApiKey[]> {
    return this.keys.listByUser(userId);
  }
}
