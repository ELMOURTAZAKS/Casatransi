import { Router } from 'express';
import { z } from 'zod';
import { LineIdParamSchema, LineScheduleQuerySchema } from '../transport/transport.dto.ts';
import type { GtfsRuntimeState } from '../transport/gtfsBootstrap.ts';

export function createAnalyticsRouter(getState: () => GtfsRuntimeState): Router {
  const router = Router();

  router.use((_req, res, next) => {
    const st = getState();
    if (!st.ready || !st.analyticsService) {
      res.setHeader('Retry-After', '3');
      res.status(503).json({
        error: st.message,
        gtfsPhase: st.phase,
        retryable: st.phase !== 'ready',
      });
      return;
    }
    next();
  });

  router.get('/network/summary', (_req, res) => {
    const service = getState().analyticsService!;
    res.json(service.getNetworkSummary());
  });

  router.get('/overview', (req, res) => {
    const service = getState().analyticsService!;
    const qSchema = z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      clockSec: z.coerce.number().int().min(0).max(48 * 3600).optional(),
      serviceId: z.string().max(40).optional(),
    });
    const parsed = qSchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid overview query parameters' });
      return;
    }
    res.json(service.getNetworkOverview(parsed.data));
  });

  router.get('/lines/:lineId/stringline', (req, res) => {
    const service = getState().analyticsService!;
    const params = LineIdParamSchema.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: 'Invalid lineId parameter' });
      return;
    }
    const query = LineScheduleQuerySchema.safeParse(req.query);
    if (!query.success) {
      res.status(400).json({ error: 'Invalid query parameters' });
      return;
    }
    const data = service.getLineStringline(params.data.lineId, query.data);
    if (!data) {
      res.status(404).json({ error: `Line ${params.data.lineId} not found` });
      return;
    }
    res.json(data);
  });

  router.get('/lines/:lineId/travel-profile', (req, res) => {
    const service = getState().analyticsService!;
    const params = LineIdParamSchema.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: 'Invalid lineId parameter' });
      return;
    }
    const query = LineScheduleQuerySchema.safeParse(req.query);
    if (!query.success) {
      res.status(400).json({ error: 'Invalid query parameters' });
      return;
    }
    const data = service.getLineTravelProfile(params.data.lineId, query.data);
    if (!data) {
      res.status(404).json({ error: `Line ${params.data.lineId} not found` });
      return;
    }
    res.json(data);
  });

  return router;
}
