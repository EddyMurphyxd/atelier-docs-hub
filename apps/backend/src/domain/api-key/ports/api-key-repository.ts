import type { ApiKey } from '../entities/api-key.js';

export interface CreateApiKeyInput {
  id: string;
  userId: string;
  label: string;
  hash: string;
  prefix: string;
}

export interface ApiKeyRepository {
  create(input: CreateApiKeyInput): Promise<ApiKey>;
  findActiveByPrefix(prefix: string): Promise<ApiKey[]>;
  findById(id: string): Promise<ApiKey | null>;
  listByUser(userId: string): Promise<ApiKey[]>;
  markUsed(id: string, at: Date): Promise<void>;
  revoke(id: string, at: Date): Promise<void>;
}
