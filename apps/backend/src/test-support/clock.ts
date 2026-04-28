import type { Clock } from '../domain/auth/ports/clock.js';

export class FakeClock implements Clock {
  private current: number;
  constructor(start: Date | number = 0) {
    this.current = start instanceof Date ? start.getTime() : start;
  }
  now() {
    return new Date(this.current);
  }
  advance(ms: number) {
    this.current += ms;
  }
  set(d: Date | number) {
    this.current = d instanceof Date ? d.getTime() : d;
  }
}
