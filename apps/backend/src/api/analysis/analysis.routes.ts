import { Hono } from 'hono';
import type { AppVariables } from '../../app.js';
import type { GetAnalysisUseCase } from '../../application/analysis/get-analysis.use-case.js';

export function buildAnalysisRoutes(getAnalysis: GetAnalysisUseCase) {
  const app = new Hono<{ Variables: AppVariables }>();

  app.get('/:id/analysis', async (c) => {
    const result = await getAnalysis.execute(c.req.param('id'));
    return c.json({ data: result });
  });

  return app;
}
