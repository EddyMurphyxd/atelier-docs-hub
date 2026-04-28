import type { Clock } from '../../domain/auth/ports/clock.js';

export const systemClock: Clock = {
  now: () => new Date(),
};
