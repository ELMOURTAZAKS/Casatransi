import { Router } from 'express';
import { z } from 'zod';

export function createTelemetryRouter(): Router {
  const router = Router();

  router.get('/availability', (_req, res) => {
    res.json({
      avlFeedConnected: false,
      gtfsRealtimeConnected: false,
      historicalObservationsCount: 0,
      sourceStatus: 'unavailable',
      message:
        'Aucun flux AVL/GPS temps réel ni archive d’observations historiques n’est connecté dans cet environnement.',
      scheduledAnimationEndpoint: '/api/v1/scheduling/animation/vehicles',
    });
  });

  router.get('/observations', (_req, res) => {
    res.json({
      available: false,
      sourceStatus: 'unavailable',
      observations: [],
      message:
        'Données AVL/GPS indisponibles — aucune position temps réel synthétique n’est substituée aux lignes GTFS.',
    });
  });

  router.get('/vehicles/:vehicleId', (req, res) => {
    const p = z
      .object({ vehicleId: z.string().min(1).max(64).regex(/^[A-Za-z0-9_.:-]+$/) })
      .safeParse(req.params);
    if (!p.success) {
      res.status(400).json({ error: 'Identifiant véhicule invalide' });
      return;
    }
    res.json({
      vehicleId: p.data.vehicleId,
      available: false,
      sourceStatus: 'unavailable',
      plateNumber: null,
      realSpeedKmh: null,
      occupancyPct: null,
      lastGpsTimestampIso: null,
      message:
        'Télémétrie véhicule temps réel indisponible (aucun boîtier AVL/GPS connecté). Consultez le détail de la course GTFS correspondante lorsque l’identifiant provient d’un horaire théorique.',
    });
  });

  return router;
}
