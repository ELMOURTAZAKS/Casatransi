import { Router } from 'express';
import { PredictionEtaRequestSchema } from './prediction.dto.ts';
import type { PredictionAdapter } from './prediction.adapter.ts';

export function createPredictionRouter(adapter: PredictionAdapter): Router {
  const router = Router();

  router.get('/status', async (_req, res) => {
    const status = await adapter.getStatus();
    res.json(status);
  });

  router.post('/eta', async (req, res) => {
    const parsed = PredictionEtaRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid ETA prediction payload', details: parsed.error.flatten() });
      return;
    }
    const result = await adapter.predictEta(parsed.data);
    res.json(result);
  });

  return router;
}
