export class PlaintextPassword {
  readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  static of(raw: string): PlaintextPassword {
    if (typeof raw !== 'string' || raw.length < 8) {
      throw new Error('Password must be at least 8 characters');
    }
    return new PlaintextPassword(raw);
  }

  toJSON(): string {
    return '[REDACTED]';
  }

  toString(): string {
    return '[REDACTED]';
  }
}
