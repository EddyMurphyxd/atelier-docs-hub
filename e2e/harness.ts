import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  S3Client,
  CreateBucketCommand,
  DeleteBucketCommand,
  ListObjectsV2Command,
  DeleteObjectsCommand,
} from '@aws-sdk/client-s3';
import { Client as PgClient } from 'pg';

import { createPrisma, type PrismaClient } from '@ai-content/db';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(here, '..');

export interface ScenarioOptions {
  name: string;
  apiBaseUrl?: string;
  withUi?: boolean;
}

export interface Scenario {
  id: string;
  name: string;
  schema: string;
  bucket: string;
  apiBaseUrl: string;
  db: PrismaClient;
  api: ApiClient;
  setClock(date: Date): void;
  resetClock(): void;
  spawnMcp(): Promise<McpHandle>;
  teardown(): Promise<void>;
}

export interface ApiClient {
  request<T = unknown>(path: string, init?: RequestInit): Promise<T>;
}

export interface McpHandle {
  process: ChildProcess;
  send(message: unknown): void;
  close(): Promise<void>;
}

export async function setupScenario(opts: ScenarioOptions): Promise<Scenario> {
  const id = randomUUID();
  const safeId = id.replace(/-/g, '_');
  const schema = `scenario_${safeId}`;
  const bucket = `ai-content-dev-${id}`;
  const apiBaseUrl = opts.apiBaseUrl ?? process.env.API_BASE_URL ?? 'http://localhost:3000';

  await createSchema(schema);
  const s3 = createS3();
  await ensureBucket(s3, bucket);

  const db = createPrisma({ schema });
  await applySchemaMigrations(schema);

  const originalNow = Date.now;
  let frozenAt: number | null = null;

  const scenario: Scenario = {
    id,
    name: opts.name,
    schema,
    bucket,
    apiBaseUrl,
    db,
    api: createApiClient(apiBaseUrl),
    setClock(date: Date) {
      frozenAt = date.getTime();
      Date.now = () => frozenAt!;
    },
    resetClock() {
      frozenAt = null;
      Date.now = originalNow;
    },
    async spawnMcp(): Promise<McpHandle> {
      return spawnMcpServer(schema, bucket);
    },
    async teardown() {
      Date.now = originalNow;
      await db.$disconnect();
      await dropSchema(schema);
      await emptyAndDeleteBucket(s3, bucket);
    },
  };

  return scenario;
}

function createApiClient(baseUrl: string): ApiClient {
  return {
    async request<T>(path: string, init: RequestInit = {}): Promise<T> {
      const res = await fetch(`${baseUrl}${path}`, init);
      const text = await res.text();
      if (!res.ok) {
        throw new Error(`API ${res.status} ${res.statusText}: ${text}`);
      }
      return text ? (JSON.parse(text) as T) : (undefined as T);
    },
  };
}

async function createSchema(schema: string): Promise<void> {
  const pg = new PgClient({ connectionString: rootDatabaseUrl() });
  await pg.connect();
  try {
    await pg.query(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
  } finally {
    await pg.end();
  }
}

async function dropSchema(schema: string): Promise<void> {
  const pg = new PgClient({ connectionString: rootDatabaseUrl() });
  await pg.connect();
  try {
    await pg.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  } finally {
    await pg.end();
  }
}

async function applySchemaMigrations(schema: string): Promise<void> {
  // Apply Prisma migrations into the scenario schema by running
  // `prisma migrate deploy` with a schema-scoped DATABASE_URL.
  const url = appendSchema(rootDatabaseUrl(), schema);
  const child = spawn('pnpm', ['--filter', '@ai-content/db', 'prisma:migrate-deploy'], {
    cwd: ROOT,
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
  await new Promise<void>((res, rej) => {
    child.on('exit', (code) =>
      code === 0 ? res() : rej(new Error(`prisma migrate deploy exited ${code}`)),
    );
  });
}

function appendSchema(url: string, schema: string): string {
  const u = new URL(url);
  u.searchParams.set('schema', schema);
  return u.toString();
}

function rootDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');
  return url;
}

function createS3(): S3Client {
  return new S3Client({
    endpoint: process.env.S3_ENDPOINT ?? 'http://localhost:9000',
    region: process.env.AWS_REGION ?? 'us-east-1',
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY ?? 'minioadmin',
      secretAccessKey: process.env.S3_SECRET_KEY ?? 'minioadmin',
    },
    forcePathStyle: true,
  });
}

async function ensureBucket(s3: S3Client, bucket: string): Promise<void> {
  try {
    await s3.send(new CreateBucketCommand({ Bucket: bucket }));
  } catch (err) {
    const code = (err as { name?: string }).name;
    if (code !== 'BucketAlreadyOwnedByYou' && code !== 'BucketAlreadyExists') throw err;
  }
}

async function emptyAndDeleteBucket(s3: S3Client, bucket: string): Promise<void> {
  let token: string | undefined;
  do {
    const list = await s3.send(
      new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token }),
    );
    if (list.Contents && list.Contents.length > 0) {
      await s3.send(
        new DeleteObjectsCommand({
          Bucket: bucket,
          Delete: { Objects: list.Contents.map((o) => ({ Key: o.Key! })) },
        }),
      );
    }
    token = list.IsTruncated ? list.NextContinuationToken : undefined;
  } while (token);
  try {
    await s3.send(new DeleteBucketCommand({ Bucket: bucket }));
  } catch {
    // best-effort
  }
}

async function spawnMcpServer(schema: string, bucket: string): Promise<McpHandle> {
  const url = appendSchema(rootDatabaseUrl(), schema);
  const child = spawn(
    'pnpm',
    ['--filter', '@ai-content/mcp-server', 'start'],
    {
      cwd: ROOT,
      env: {
        ...process.env,
        MCP_TRANSPORT: 'stdio',
        DATABASE_URL: url,
        S3_BUCKET: bucket,
        BEDROCK_MOCK: 'true',
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    },
  );
  return {
    process: child,
    send(message: unknown) {
      child.stdin?.write(`${JSON.stringify(message)}\n`);
    },
    close: () =>
      new Promise<void>((res) => {
        child.once('exit', () => res());
        child.kill('SIGTERM');
      }),
  };
}

export async function writeScenarioReport(runId: string, payload: unknown): Promise<void> {
  const dir = join(ROOT, 'e2e', 'reports', runId);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'report.json'), JSON.stringify(payload, null, 2));
}
