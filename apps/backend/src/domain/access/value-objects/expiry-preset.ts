import { ValidationError } from '../errors/index.js';

export type ExpiryPreset = '1h' | '24h' | '7d' | 'custom';

const PRESET_MS: Record<Exclude<ExpiryPreset, 'custom'>, number> = {
  '1h': 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
};

export function resolveExpiry(preset: ExpiryPreset, customDate: Date | undefined, now: Date): Date {
  if (preset === 'custom') {
    if (!customDate) throw new ValidationError('Custom expiry requires an explicit date');
    if (customDate <= now) throw new ValidationError('Expiry must be in the future');
    return customDate;
  }
  return new Date(now.getTime() + PRESET_MS[preset]);
}
