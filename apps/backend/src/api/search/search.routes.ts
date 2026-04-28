import { Hono } from 'hono';
import { z } from 'zod';
import type { AppVariables } from '../../app.js';
import type { BrowseContentUseCase } from '../../application/search/browse-content.use-case.js';
import type { SearchContentUseCase } from '../../application/search/search-content.use-case.js';

export interface SearchRoutesDeps {
  browse: BrowseContentUseCase;
  search: SearchContentUseCase;
}

const limitSchema = z.coerce.number().int().min(1).max(100).default(20);

export function buildSearchRoutes(deps: SearchRoutesDeps) {
  const app = new Hono<{ Variables: AppVariables }>();

  // GET /search — full-text search. MUST be registered BEFORE GET /:id (mounted later).
  app.get('/search', async (c) => {
    const identity = c.get('identity');
    const limit = limitSchema.parse(c.req.query('limit'));
    const page = await deps.search.execute({
      identity,
      q: c.req.query('q') ?? '',
      filters: {
        kind: c.req.query('kind') ?? null,
        ownerId: c.req.query('ownerId') ?? null,
        tags: c.req.query('tags') ?? null,
        publishedAfter: c.req.query('publishedAfter') ?? null,
        publishedBefore: c.req.query('publishedBefore') ?? null,
      },
      cursor: c.req.query('cursor'),
      limit,
    });
    return c.json({ data: page });
  });

  // GET / — browse accessible published content
  app.get('/', async (c) => {
    const identity = c.get('identity');
    const limit = limitSchema.parse(c.req.query('limit'));
    const page = await deps.browse.execute({
      identity,
      filters: {
        kind: c.req.query('kind') ?? null,
        ownerId: c.req.query('ownerId') ?? null,
        tags: c.req.query('tags') ?? null,
        publishedAfter: c.req.query('publishedAfter') ?? null,
        publishedBefore: c.req.query('publishedBefore') ?? null,
      },
      cursor: c.req.query('cursor'),
      limit,
    });
    return c.json({ data: page });
  });

  return app;
}
