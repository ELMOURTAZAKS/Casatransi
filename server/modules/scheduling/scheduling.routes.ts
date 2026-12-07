import { Router } from 'express';
import { z } from 'zod';
import { LineIdParamSchema } from '../transport/transport.dto.ts';
import type { GtfsRuntimeState } from '../transport/gtfsBootstrap.ts';

export function createSchedulingRouter(getState: () => GtfsRuntimeState): Router {
  const router = Router();

  router.use((_req, res, next) => {
    const st = getState();
    if (!st.ready || !st.schedulingService) {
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

  router.get('/lines/:lineId/frequencies', (req, res) => {
    const service = getState().schedulingService!;
    const params = LineIdParamSchema.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: 'Invalid lineId parameter' });
      return;
    }
    const qSchema = z.object({
      patternId: z.string().max(64).optional(),
      serviceId: z.string().max(40).optional(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    });
    const parsed = qSchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid query parameters' });
      return;
    }
    const profile = service.getLineFrequencyProfile(params.data.lineId, parsed.data);
    if (!profile) {
      res.status(404).json({ error: `Line ${params.data.lineId} not found` });
      return;
    }
    res.json(profile);
  });

  router.get('/animation/vehicles', (req, res) => {
    const service = getState().schedulingService!;
    const qSchema = z.object({
      lineId: z.string().max(32).regex(/^[A-Za-z0-9_-]+$/).optional(),
      patternId: z.string().max(64).regex(/^[A-Za-z0-9_-]+$/).optional(),
      serviceId: z.string().max(40).optional(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      clockSec: z.coerce.number().int().min(0).max(48 * 3600).default(8 * 3600 + 30 * 60),
      limit: z.coerce.number().int().min(1).max(150).optional(),
    });
    const parsed = qSchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid animation query', details: parsed.error.flatten() });
      return;
    }
    res.json(service.getScheduledAnimatedVehicles(parsed.data));
  });

  router.get('/trips/:tripId', (req, res) => {
    const service = getState().schedulingService!;
    const pSchema = z.object({
      tripId: z.string().min(1).max(96).regex(/^[A-Za-z0-9_.:-]+$/),
    });
    const params = pSchema.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: 'Invalid tripId parameter' });
      return;
    }
    const qSchema = z.object({
      clockSec: z.coerce.number().int().min(0).max(48 * 3600).default(8 * 3600 + 30 * 60),
    });
    const query = qSchema.safeParse(req.query);
    if (!query.success) {
      res.status(400).json({ error: 'Invalid trip query' });
      return;
    }
    const detail = service.getTripDetail(params.data.tripId, query.data.clockSec);
    if (!detail) {
      res.status(404).json({ error: `Course ${params.data.tripId} introuvable dans le GTFS.` });
      return;
    }
    res.json(detail);
  });

  return router;
}
