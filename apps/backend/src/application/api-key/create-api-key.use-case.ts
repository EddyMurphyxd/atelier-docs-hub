import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { ApiKey } from '../../domain/api-key/entities/api-key.js';
import type { ApiKeyRepository } from '../../domain/api-key/ports/api-key-repository.js';
import type { ApiKeyGenerator } from '../../domain/api-key/services/api-key-generator.js';

export interface CreateApiKeyInput {
  userId: string;
  label: string;
}

export interface CreateApiKeyOutput {
  apiKey: ApiKey;
  rawKey: string;
}

export class CreateApiKeyUseCase {
  constructor(
    private readonly keys: ApiKeyRepository,
    private readonly generator: ApiKeyGenerator,
    private readonly hashCost: number = 10,
  ) {}

  async execute(input: CreateApiKeyInput): Promise<CreateApiKeyOutput> {
    const label = input.label.trim();
    if (!label) {
      throw new Error('label is required');
    }
    const { raw, prefix } = this.generator.generate();
    const hash = await bcrypt.hash(raw, this.hashCost);
    const apiKey = await this.keys.create({
      id: randomUUID(),
      userId: input.userId,
      label,
      hash,
      prefix,
    });
    return { apiKey, rawKey: raw };
  }
}
