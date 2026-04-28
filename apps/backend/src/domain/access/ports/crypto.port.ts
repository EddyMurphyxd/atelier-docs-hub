export interface CryptoService {
  randomBytes(size: number): Buffer;
  sha256hex(data: Buffer | string): string;
}
