export class AccessDeniedError extends Error {
  constructor(reason: string = 'Access denied') {
    super(reason);
    this.name = 'AccessDeniedError';
  }
}

export class ForbiddenError extends Error {
  constructor(message: string = 'Forbidden') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export class LinkExpiredError extends Error {
  constructor() {
    super('Link expired or revoked');
    this.name = 'LinkExpiredError';
  }
}

export class NotFoundError extends Error {
  constructor(resource: string) {
    super(`${resource} not found`);
    this.name = 'NotFoundError';
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}
