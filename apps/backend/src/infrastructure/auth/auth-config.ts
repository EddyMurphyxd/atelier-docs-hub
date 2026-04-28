import { readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { z } from 'zod';
import { ConfigError } from '../../domain/auth/errors/index.js';

function resolveKey(inline: string | undefined, path: string | undefined): string | undefined {
  if (inline) return inline;
  if (path) {
    const base = process.env['INIT_CWD'] ?? process.cwd();
    const abs = isAbsolute(path) ? path : resolve(base, path);
    try {
      return readFileSync(abs, 'utf8');
    } catch (err) {
      throw new ConfigError(`Failed to read JWT key from path "${abs}": ${(err as Error).message}`);
    }
  }
  return undefined;
}

const RAW_SCHEMA = z
  .object({
    JWT_ISSUER: z.string().min(1),
    JWT_PRIVATE_KEY: z.string().min(1).optional(),
    JWT_PRIVATE_KEY_PATH: z.string().min(1).optional(),
    JWT_PUBLIC_KEY: z.string().min(1).optional(),
    JWT_PUBLIC_KEY_PATH: z.string().min(1).optional(),
    JWT_JWKS_URI: z.string().url().optional(),
    JWT_ACCESS_TTL_SECONDS: z
      .string()
      .optional()
      .transform((v) => (v ? Number(v) : 3600))
      .pipe(z.number().int().positive().max(86400)),
    JWT_ISSUE_LOCAL: z
      .string()
      .optional()
      .transform((v) => (v ?? 'true').toLowerCase() !== 'false'),
    LOGIN_RATE_LIMIT_MAX: z
      .string()
      .optional()
      .transform((v) => (v ? Number(v) : 5))
      .pipe(z.number().int().positive()),
    LOGIN_RATE_LIMIT_WINDOW_SECONDS: z
      .string()
      .optional()
      .transform((v) => (v ? Number(v) : 900))
      .pipe(z.number().int().positive()),
  })
  .superRefine((cfg, ctx) => {
    if (!cfg.JWT_PUBLIC_KEY && !cfg.JWT_JWKS_URI) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Either JWT_PUBLIC_KEY or JWT_JWKS_URI must be set',
      });
    }
    if (cfg.JWT_ISSUE_LOCAL && !cfg.JWT_PRIVATE_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'JWT_PRIVATE_KEY is required when JWT_ISSUE_LOCAL is true',
      });
    }
  });

export interface AuthConfig {
  issuer: string;
  privateKeyPem?: string;
  publicKeyPem?: string;
  jwksUri?: string;
  accessTtlSeconds: number;
  issueLocal: boolean;
  rateLimit: {
    maxAttempts: number;
    windowSeconds: number;
  };
}

export function loadAuthConfig(env: NodeJS.ProcessEnv = process.env): AuthConfig {
  const normalized = {
    ...env,
    JWT_PRIVATE_KEY: resolveKey(env['JWT_PRIVATE_KEY'], env['JWT_PRIVATE_KEY_PATH']),
    JWT_PUBLIC_KEY: resolveKey(env['JWT_PUBLIC_KEY'], env['JWT_PUBLIC_KEY_PATH']),
  };
  const parsed = RAW_SCHEMA.safeParse(normalized);
  if (!parsed.success) {
    const lines = parsed.error.errors
      .map((e) => `  - ${e.path.join('.') || '(root)'}: ${e.message}`)
      .join('\n');
    throw new ConfigError(`Invalid auth configuration:\n${lines}`);
  }
  const v = parsed.data;
  return {
    issuer: v.JWT_ISSUER,
    privateKeyPem: v.JWT_PRIVATE_KEY,
    publicKeyPem: v.JWT_PUBLIC_KEY,
    jwksUri: v.JWT_JWKS_URI,
    accessTtlSeconds: v.JWT_ACCESS_TTL_SECONDS,
    issueLocal: v.JWT_ISSUE_LOCAL,
    rateLimit: {
      maxAttempts: v.LOGIN_RATE_LIMIT_MAX,
      windowSeconds: v.LOGIN_RATE_LIMIT_WINDOW_SECONDS,
    },
  };
}
