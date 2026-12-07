import { Router } from 'express';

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

  return router;
}
