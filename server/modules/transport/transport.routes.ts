import { Router } from 'express';
import { z } from 'zod';
import {
  LineIdParamSchema,
  LineScheduleQuerySchema,
  LinesQuerySchema,
} from './transport.dto.ts';
import type { GtfsBootstrapManager, GtfsRuntimeState } from './gtfsBootstrap.ts';

export function createTransportRouter(
  getState: () => GtfsRuntimeState,
  bootstrap?: GtfsBootstrapManager
): Router {
  const router = Router();

  router.post('/reload', async (_req, res) => {
    if (!bootstrap) {
      res.status(501).json({ error: 'Bootstrap manager unavailable' });
      return;
    }
    const nextState = await bootstrap.retry();
    res.status(nextState.ready ? 200 : 503).json({
      phase: nextState.phase,
      ready: nextState.ready,
      message: nextState.message,
      error: nextState.error,
      routesCount: nextState.validation?.counts.routes ?? 0,
    });
  });

  router.use((_req, res, next) => {
    const st = getState();
    if (!st.ready || !st.transportService) {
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

  router.get('/meta', (_req, res) => {
    const service = getState().transportService!;
    res.json(service.getNetworkMeta());
  });

  router.get('/lines', (req, res) => {
    const service = getState().transportService!;
    const parsed = LinesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid query parameters', details: parsed.error.flatten() });
      return;
    }
    res.json(service.listLines(parsed.data));
  });

  router.get('/lines/:lineId', (req, res) => {
    const service = getState().transportService!;
    const params = LineIdParamSchema.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: 'Invalid lineId parameter' });
      return;
    }
    const query = LinesQuerySchema.safeParse(req.query);
    const detail = service.getLineDetail(
      params.data.lineId,
      query.success ? query.data : {}
    );
    if (!detail) {
      res.status(404).json({ error: `Line ${params.data.lineId} not found in GTFS catalog` });
      return;
    }
    res.json(detail);
  });

  router.get('/lines/:lineId/schedule', (req, res) => {
    const service = getState().transportService!;
    const params = LineIdParamSchema.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: 'Invalid lineId parameter' });
      return;
    }
    const query = LineScheduleQuerySchema.safeParse(req.query);
    if (!query.success) {
      res.status(400).json({ error: 'Invalid schedule query', details: query.error.flatten() });
      return;
    }
    const schedule = service.getLineSchedule(params.data.lineId, query.data);
    if (!schedule) {
      res.status(404).json({ error: `Line ${params.data.lineId} not found` });
      return;
    }
    res.json(schedule);
  });

  router.get('/stops', (req, res) => {
    const service = getState().transportService!;
    const qSchema = z.object({
      q: z.string().max(100).default(''),
      limit: z.coerce.number().int().min(1).max(200).optional(),
    });
    const parsed = qSchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid stops query' });
      return;
    }
    res.json({ stops: service.searchStops(parsed.data.q, parsed.data.limit) });
  });

  return router;
}
