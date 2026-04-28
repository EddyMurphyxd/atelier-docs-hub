import type { ShareableLinkRepository } from '../ports/shareable-link.repository.js';
import type { CryptoService } from '../ports/crypto.port.js';
import type { ShareableLink } from '../entities/shareable-link.js';
import type { Clock } from '../../auth/ports/clock.js';
import { resolveExpiry, type ExpiryPreset } from '../value-objects/expiry-preset.js';

export interface GenerateLinkResult {
  link: ShareableLink;
  rawToken: string;
}

export class ShareableLinkService {
  constructor(
    private readonly links: ShareableLinkRepository,
    private readonly crypto: CryptoService,
    private readonly clock: Clock,
  ) {}

  async generate(
    contentId: string,
    createdBy: string,
    preset: ExpiryPreset,
    customDate?: Date,
  ): Promise<GenerateLinkResult> {
    const now = this.clock.now();
    const expiresAt = resolveExpiry(preset, customDate, now);
    const rawBytes = this.crypto.randomBytes(32);
    const rawToken = rawBytes.toString('base64url');
    const tokenHash = this.crypto.sha256hex(rawToken);
    const link = await this.links.create({ contentId, tokenHash, createdBy, expiresAt });
    return { link, rawToken };
  }
}
