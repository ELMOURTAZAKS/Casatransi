import { Router } from 'express';
import type { GtfsRuntimeState } from '../transport/gtfsBootstrap.ts';
import {
  AddIncidentNoteSchema,
  CreateIncidentSchema,
  IncidentIdParamSchema,
  IncidentsQuerySchema,
  UpdateIncidentStatusSchema,
} from './incidents.dto.ts';

export function createIncidentsRouter(getState: () => GtfsRuntimeState): Router {
  const router = Router();

  router.use((_req, res, next) => {
    const st = getState();
    if (!st.ready || !st.incidentsService) {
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

  router.get('/summary', (_req, res) => {
    const service = getState().incidentsService!;
    res.json(service.getSummary());
  });

  router.get('/', (req, res) => {
    const service = getState().incidentsService!;
    const parsed = IncidentsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Paramètres de filtrage invalides', details: parsed.error.flatten() });
      return;
    }
    res.json(service.listIncidents(parsed.data));
  });

  router.get('/:id', (req, res) => {
    const service = getState().incidentsService!;
    const params = IncidentIdParamSchema.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: 'Identifiant d’incident invalide' });
      return;
    }
    const item = service.getIncidentById(params.data.id);
    if (!item) {
      res.status(404).json({ error: `Incident « ${params.data.id} » introuvable.` });
      return;
    }
    res.json(item);
  });

  router.post('/', (req, res) => {
    const service = getState().incidentsService!;
    const parsed = CreateIncidentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Données de création d’incident invalides', details: parsed.error.flatten() });
      return;
    }
    const result = service.createIncident(parsed.data);
    if (!result.ok) {
      res.status(result.statusCode).json({ error: result.error });
      return;
    }
    res.status(201).json(result.incident);
  });

  router.patch('/:id/status', (req, res) => {
    const service = getState().incidentsService!;
    const params = IncidentIdParamSchema.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: 'Identifiant d’incident invalide' });
      return;
    }
    const parsed = UpdateIncidentStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Statut invalide', details: parsed.error.flatten() });
      return;
    }
    const result = service.transitionStatus(params.data.id, parsed.data);
    if (!result.ok) {
      res.status(result.statusCode).json({ error: result.error });
      return;
    }
    res.json(result.incident);
  });

  router.post('/:id/notes', (req, res) => {
    const service = getState().incidentsService!;
    const params = IncidentIdParamSchema.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: 'Identifiant d’incident invalide' });
      return;
    }
    const parsed = AddIncidentNoteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Note invalide', details: parsed.error.flatten() });
      return;
    }
    const result = service.addNote(params.data.id, parsed.data);
    if (!result.ok) {
      res.status(result.statusCode).json({ error: result.error });
      return;
    }
    res.status(201).json(result.incident);
  });

  return router;
}
