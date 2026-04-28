import { Hono } from 'hono';
import { z } from 'zod';
import type { AppVariables } from '../../app.js';
import { requireRole } from '../auth/jwt.middleware.js';
import type { UploadContentUseCase } from '../../application/content/upload-content.use-case.js';
import type { PublishContentUseCase } from '../../application/content/publish-content.use-case.js';
import type { GetPreviewUrlUseCase } from '../../application/content/get-preview-url.use-case.js';
import type { UpdateMetadataUseCase } from '../../application/content/update-metadata.use-case.js';
import type { GetContentUseCase } from '../../application/content/get-content.use-case.js';
import type { GetUploadUrlUseCase } from '../../application/content/get-upload-url.use-case.js';
import type { RegisterUploadUseCase } from '../../application/content/register-upload.use-case.js';
import type { ContentKind } from '@ai-content/db';

export interface ContentRoutesDeps {
  upload: UploadContentUseCase;
  publish: PublishContentUseCase;
  getPreviewUrl: GetPreviewUrlUseCase;
  updateMetadata: UpdateMetadataUseCase;
  getContent: GetContentUseCase;
  getUploadUrl: GetUploadUrlUseCase;
  registerUpload: RegisterUploadUseCase;
}

const CONTENT_KINDS: ContentKind[] = ['IMAGE', 'DOCUMENT', 'CODE', 'TEXT', 'MARKDOWN'];

const uploadUrlBodySchema = z.object({
  filename: z.string().min(1),
  mimeType: z.string().min(1),
});

const registerUploadBodySchema = z.object({
  contentId: z.string().uuid(),
  s3Key: z.string().min(1),
  mimeType: z.string().min(1),
  kind: z.enum(['IMAGE', 'DOCUMENT', 'CODE', 'TEXT', 'MARKDOWN']),
  title: z.string().min(1).max(255),
  description: z.string().max(2000).optional(),
  tags: z.array(z.string().max(50)).max(20).optional(),
});

const uploadFromUrlBodySchema = z.object({
  sourceUrl: z.string().url(),
  mimeType: z.string().min(1),
  kind: z.enum(['IMAGE', 'DOCUMENT', 'CODE', 'TEXT', 'MARKDOWN']),
  title: z.string().min(1).max(255),
  description: z.string().max(2000).optional(),
  tags: z.array(z.string().max(50)).max(20).optional(),
});

const updateBodySchema = z.object({
  title: z.string().min(1).max(255).optional(),
  description: z.string().max(2000).optional(),
  tags: z.array(z.string().max(50)).max(20).optional(),
});

export function buildContentRoutes(deps: ContentRoutesDeps) {
  const app = new Hono<{ Variables: AppVariables }>();

  // POST /upload — CREATOR or ADMIN
  app.post('/upload', requireRole('CREATOR', 'ADMIN'), async (c) => {
    const identity = c.get('identity');
    const body = await c.req.parseBody();

    const file = body['file'];
    if (!(file instanceof File)) {
      return c.json({ error: 'Missing file field' }, 400);
    }

    const kind = String(body['kind'] ?? '') as ContentKind;
    if (!CONTENT_KINDS.includes(kind)) {
      return c.json({ error: `kind must be one of: ${CONTENT_KINDS.join(', ')}` }, 400);
    }

    const title = String(body['title'] ?? '').trim();
    if (!title) return c.json({ error: 'title is required' }, 400);

    const description = body['description'] ? String(body['description']) : undefined;
    const rawTags = body['tags'] ? String(body['tags']) : '';
    const tags = rawTags ? rawTags.split(',').map((t) => t.trim()).filter(Boolean) : [];

    const buffer = Buffer.from(await file.arrayBuffer());

    const content = await deps.upload.execute({
      file: buffer,
      filename: file.name,
      mimeType: file.type || 'application/octet-stream',
      kind,
      title,
      description,
      tags,
      ownerId: identity.userId,
    });

    return c.json({ data: content }, 201);
  });

  // POST /upload-url — CREATOR or ADMIN — returns a presigned S3 PUT URL (no binary in body)
  app.post('/upload-url', requireRole('CREATOR', 'ADMIN'), async (c) => {
    const body = uploadUrlBodySchema.parse(await c.req.json());
    const result = await deps.getUploadUrl.execute(body.filename, body.mimeType);
    return c.json({ data: result }, 201);
  });

  // POST /upload-from-url — CREATOR or ADMIN — backend fetches a public URL and uploads to S3
  app.post('/upload-from-url', requireRole('CREATOR', 'ADMIN'), async (c) => {
    const identity = c.get('identity');
    const body = uploadFromUrlBodySchema.parse(await c.req.json());

    let fetchRes: Response;
    try {
      fetchRes = await fetch(body.sourceUrl);
    } catch {
      return c.json({ error: 'Could not fetch sourceUrl' }, 400);
    }
    if (!fetchRes.ok) {
      return c.json({ error: `sourceUrl returned HTTP ${fetchRes.status}` }, 400);
    }

    const arrayBuf = await fetchRes.arrayBuffer();
    const file = Buffer.from(arrayBuf);
    const filename = new URL(body.sourceUrl).pathname.split('/').pop() || 'upload';

    const content = await deps.upload.execute({
      file,
      filename,
      mimeType: body.mimeType,
      kind: body.kind,
      title: body.title,
      description: body.description,
      tags: body.tags,
      ownerId: identity.userId,
    });

    return c.json({ data: content }, 201);
  });

  // POST /register — CREATOR or ADMIN — registers an already-uploaded S3 object
  app.post('/register', requireRole('CREATOR', 'ADMIN'), async (c) => {
    const identity = c.get('identity');
    const body = registerUploadBodySchema.parse(await c.req.json());
    const content = await deps.registerUpload.execute({ ...body, ownerId: identity.userId });
    return c.json({ data: content }, 201);
  });

  // POST /:id/publish — CREATOR or ADMIN
  app.post('/:id/publish', requireRole('CREATOR', 'ADMIN'), async (c) => {
    const identity = c.get('identity');
    const content = await deps.publish.execute(c.req.param('id'), identity.userId, identity.role);
    return c.json({ data: content });
  });

  // GET /:id/preview — any authenticated user
  app.get('/:id/preview', async (c) => {
    const identity = c.get('identity');
    const linkToken = c.req.query('token');
    const result = await deps.getPreviewUrl.execute(c.req.param('id'), identity, linkToken);
    return c.json({ data: { url: result.url, expiresAt: result.expiresAt.toISOString() } });
  });

  // GET /:id — any authenticated user with access
  app.get('/:id', async (c) => {
    const identity = c.get('identity');
    const linkToken = c.req.query('token');
    const content = await deps.getContent.executeOne(c.req.param('id'), identity, linkToken);
    return c.json({ data: content });
  });

  // PATCH /:id — CREATOR or ADMIN
  app.patch('/:id', requireRole('CREATOR', 'ADMIN'), async (c) => {
    const identity = c.get('identity');
    const raw = await c.req.json().catch(() => ({}));
    const patch = updateBodySchema.parse(raw);

    const content = await deps.updateMetadata.execute({
      contentId: c.req.param('id'),
      requesterId: identity.userId,
      requesterRole: identity.role,
      ...patch,
    });
    return c.json({ data: content });
  });

  return app;
}
