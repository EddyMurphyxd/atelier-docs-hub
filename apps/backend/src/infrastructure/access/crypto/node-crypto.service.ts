import { randomBytes, createHash } from 'node:crypto';
import type { CryptoService } from '../../../domain/access/ports/crypto.port.js';

export class NodeCryptoService implements CryptoService {
  randomBytes(size: number): Buffer {
    return randomBytes(size);
  }
  sha256hex(data: Buffer | string): string {
    return createHash('sha256').update(data).digest('hex');
  }
}
