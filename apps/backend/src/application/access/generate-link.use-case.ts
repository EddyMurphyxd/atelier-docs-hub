import type { ShareableLinkService, GenerateLinkResult } from '../../domain/access/services/shareable-link.service.js';
import type { ExpiryPreset } from '../../domain/access/value-objects/expiry-preset.js';

export interface GenerateLinkInput {
  contentId: string;
  createdBy: string;
  preset: ExpiryPreset;
  customDate?: Date;
}

export class GenerateLinkUseCase {
  constructor(private readonly service: ShareableLinkService) {}
  execute(input: GenerateLinkInput): Promise<GenerateLinkResult> {
    return this.service.generate(input.contentId, input.createdBy, input.preset, input.customDate);
  }
}
