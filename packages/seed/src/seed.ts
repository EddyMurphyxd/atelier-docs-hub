import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { S3Client, PutObjectCommand, CreateBucketCommand } from '@aws-sdk/client-s3';
import bcrypt from 'bcryptjs';

import { ContentKind, Role, Visibility, createPrisma } from '@ai-content/db';

const here = dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = join(here, '..', '..', '..', 'e2e', 'fixtures');

const SEED_USERS = [
  { email: 'admin@local.test', displayName: 'Local Admin', role: Role.ADMIN, password: 'dev-admin' },
  {
    email: 'creator@local.test',
    displayName: 'Local Creator',
    role: Role.CREATOR,
    password: 'dev-creator',
  },
  {
    email: 'reviewer@local.test',
    displayName: 'Local Reviewer',
    role: Role.REVIEWER,
    password: 'dev-reviewer',
  },
] as const;

const SEED_TEAMS = [
  { name: 'Marketing', description: 'Marketing team' },
  { name: 'Engineering', description: 'Engineering team' },
] as const;

interface SeedContent {
  fixture: string;
  title: string;
  description: string;
  kind: ContentKind;
  mimeType: string;
}

const SEED_CONTENT: SeedContent[] = [
  {
    fixture: 'sample.png',
    title: 'Sample brand image',
    description: 'AI-generated brand exploration',
    kind: ContentKind.IMAGE,
    mimeType: 'image/png',
  },
  {
    fixture: 'sample.pdf',
    title: 'Spec doc',
    description: 'Drafted specification',
    kind: ContentKind.DOCUMENT,
    mimeType: 'application/pdf',
  },
  {
    fixture: 'sample.ts',
    title: 'Helper utility',
    description: 'Generated TypeScript helper',
    kind: ContentKind.CODE,
    mimeType: 'text/x-typescript',
  },
  {
    fixture: 'sample.txt',
    title: 'Notes from brainstorm',
    description: 'Plain-text brainstorm output',
    kind: ContentKind.TEXT,
    mimeType: 'text/plain',
  },
  {
    fixture: 'sample.md',
    title: 'Onboarding guide',
    description: 'Markdown onboarding draft',
    kind: ContentKind.MARKDOWN,
    mimeType: 'text/markdown',
  },
];

async function main(): Promise<void> {
  const prisma = createPrisma();
  const s3 = createS3Client();
  const bucket = process.env.S3_BUCKET ?? 'ai-content-dev';

  await ensureBucket(s3, bucket);

  const users = await Promise.all(SEED_USERS.map((u) => upsertUser(prisma, u)));
  const teams = await Promise.all(SEED_TEAMS.map((t) => upsertTeam(prisma, t.name, t.description)));

  for (const user of users) {
    for (const team of teams) {
      await prisma.teamMember.upsert({
        where: { userId_teamId: { userId: user.id, teamId: team.id } },
        update: {},
        create: { userId: user.id, teamId: team.id },
      });
    }
  }

  const creator = users.find((u) => u.role === Role.CREATOR)!;
  await ensureFixtures();
  for (const item of SEED_CONTENT) {
    await upsertContent(prisma, s3, bucket, creator.id, item);
  }

  console.info('Seed complete.');
  console.info(`  Users:    ${users.length} (admin/creator/reviewer)`);
  console.info(`  Teams:    ${teams.map((t) => t.name).join(', ')}`);
  console.info(`  Content:  ${SEED_CONTENT.length} items uploaded to ${bucket}/`);

  await prisma.$disconnect();
}

function createS3Client(): S3Client {
  const endpoint = process.env.S3_ENDPOINT ?? 'http://localhost:9000';
  return new S3Client({
    endpoint,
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
    if (code !== 'BucketAlreadyOwnedByYou' && code !== 'BucketAlreadyExists') {
      throw err;
    }
  }
}

async function upsertUser(
  prisma: ReturnType<typeof createPrisma>,
  u: (typeof SEED_USERS)[number],
): Promise<{ id: string; role: Role }> {
  const passwordHash = await bcrypt.hash(u.password, 10);
  const user = await prisma.user.upsert({
    where: { email: u.email },
    update: { displayName: u.displayName, role: u.role, active: true },
    create: {
      email: u.email,
      displayName: u.displayName,
      role: u.role,
      passwordHash,
      active: true,
    },
  });
  return { id: user.id, role: user.role };
}

async function upsertTeam(
  prisma: ReturnType<typeof createPrisma>,
  name: string,
  description: string,
): Promise<{ id: string; name: string }> {
  const team = await prisma.team.upsert({
    where: { name },
    update: { description },
    create: { name, description },
  });
  return { id: team.id, name: team.name };
}

async function upsertContent(
  prisma: ReturnType<typeof createPrisma>,
  s3: S3Client,
  bucket: string,
  ownerId: string,
  item: SeedContent,
): Promise<void> {
  const fixturePath = join(FIXTURES_DIR, item.fixture);
  const body = await readFile(fixturePath);
  const s3Key = `seed/${item.fixture}`;

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: s3Key,
      Body: body,
      ContentType: item.mimeType,
    }),
  );

  const checksum = createHash('sha256').update(body).digest('hex');

  const existing = await prisma.content.findFirst({
    where: { ownerId, s3Key },
  });
  if (existing) {
    await prisma.content.update({
      where: { id: existing.id },
      data: {
        title: item.title,
        description: item.description,
        kind: item.kind,
        mimeType: item.mimeType,
        sizeBytes: body.length,
        checksum,
        visibility: Visibility.TEAM,
        publishedAt: existing.publishedAt ?? new Date(),
      },
    });
  } else {
    await prisma.content.create({
      data: {
        ownerId,
        s3Key,
        title: item.title,
        description: item.description,
        kind: item.kind,
        mimeType: item.mimeType,
        sizeBytes: body.length,
        checksum,
        visibility: Visibility.TEAM,
        publishedAt: new Date(),
      },
    });
  }
}

async function ensureFixtures(): Promise<void> {
  const entries = await readdir(FIXTURES_DIR);
  for (const item of SEED_CONTENT) {
    if (!entries.includes(item.fixture)) {
      throw new Error(`Missing fixture file: ${item.fixture} in ${FIXTURES_DIR}`);
    }
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
