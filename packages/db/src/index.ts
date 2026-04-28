import { PrismaClient } from '@prisma/client';

export type {
  User,
  Team,
  TeamMember,
  Content,
  Session,
  ContentGrant,
  ShareableLink,
  ApiKey,
} from '@prisma/client';
export { Prisma, Role, ContentKind, Visibility, GranteeType } from '@prisma/client';

export interface CreatePrismaOptions {
  databaseUrl?: string;
  schema?: string;
}

export function createPrisma(opts: CreatePrismaOptions = {}): PrismaClient {
  const baseUrl = opts.databaseUrl ?? process.env.DATABASE_URL;
  if (!baseUrl) {
    throw new Error('DATABASE_URL is required (or pass databaseUrl option)');
  }
  const url = opts.schema ? appendSchema(baseUrl, opts.schema) : baseUrl;
  return new PrismaClient({ datasources: { db: { url } } });
}

function appendSchema(url: string, schema: string): string {
  const u = new URL(url);
  u.searchParams.set('schema', schema);
  return u.toString();
}

export { PrismaClient };
