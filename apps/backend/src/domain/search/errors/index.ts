export class InvalidSearchQueryError extends Error {
  constructor(detail: string) {
    super(detail);
    this.name = 'InvalidSearchQueryError';
  }
}

export class InvalidCursorError extends Error {
  constructor() {
    super('Cursor is invalid or malformed');
    this.name = 'InvalidCursorError';
  }
}
