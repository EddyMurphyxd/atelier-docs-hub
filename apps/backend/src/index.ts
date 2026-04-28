import { serve } from '@hono/node-server';
import { createPrisma } from '@ai-content/db';
import { buildApp } from './app.js';
import { composeAuth } from './infrastructure/auth/composition-root.js';
import { composeAccess } from './infrastructure/access/composition-root.js';
import { composeContent, buildS3Client } from './infrastructure/content/composition-root.js';
import { composeSearch } from './infrastructure/search/composition-root.js';
import { composeApiKey } from './infrastructure/api-key/composition-root.js';
import { composeInteraction } from './infrastructure/interaction/composition-root.js';
import { composeAnalysis } from './infrastructure/analysis/composition-root.js';
import { logger } from './infrastructure/logging/logger.js';

const port = Number(process.env.PORT ?? 3000);
const baseUrl = process.env.PUBLIC_BASE_URL ?? `http://localhost:${port}`;
const frontendBase = process.env.FRONTEND_BASE_URL ?? 'http://localhost:5173';

async function main() {
  const prisma = createPrisma();
  const s3 = buildS3Client();
  const auth = composeAuth();
  const access = composeAccess(prisma, baseUrl, frontendBase);
  const search = composeSearch(prisma);
  const apiKey = composeApiKey({ prisma, issuer: auth.tokenIssuer });
  const interaction = composeInteraction(prisma);

  const analysis = await composeAnalysis(prisma, s3);
  const content = composeContent(
    prisma,
    access.checker,
    access.grants.grantAccess,
    access.members,
    analysis.enqueue,
  );

  const app = buildApp(auth, access, content, search, apiKey, interaction, analysis.getAnalysis);

  serve({ fetch: app.fetch, port }, (info) => {
    logger.info({ port: info.port }, 'backend listening');
  });
}

main().catch((err) => {
  logger.error({ err }, 'backend failed to start');
  process.exit(1);
});
