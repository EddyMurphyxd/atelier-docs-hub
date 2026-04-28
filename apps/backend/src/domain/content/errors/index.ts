export class ContentNotFoundError extends Error {
  constructor(id: string) {
    super(`Content not found: ${id}`);
    this.name = 'ContentNotFoundError';
  }
}

export class ContentAlreadyPublishedError extends Error {
  constructor(id: string) {
    super(`Content already published: ${id}`);
    this.name = 'ContentAlreadyPublishedError';
  }
}

export class ContentForbiddenError extends Error {
  constructor() {
    super('You do not have permission to modify this content');
    this.name = 'ContentForbiddenError';
  }
}

export class FileTooLargeError extends Error {
  constructor(maxBytes: number) {
    super(`File exceeds maximum size of ${maxBytes} bytes`);
    this.name = 'FileTooLargeError';
  }
}

export class InvalidContentTypeError extends Error {
  constructor(detail: string) {
    super(detail);
    this.name = 'InvalidContentTypeError';
  }
}
