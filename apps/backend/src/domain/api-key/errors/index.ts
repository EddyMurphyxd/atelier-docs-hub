export class InvalidApiKeyError extends Error {
  readonly code = 'INVALID_API_KEY' as const;
  constructor() {
    super('API key is invalid or revoked');
    this.name = 'InvalidApiKeyError';
  }
}

export class ApiKeyNotFoundError extends Error {
  readonly code = 'API_KEY_NOT_FOUND' as const;
  constructor(id: string) {
    super(`API key ${id} not found`);
    this.name = 'ApiKeyNotFoundError';
  }
}
