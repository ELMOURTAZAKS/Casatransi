import { Router } from 'express';

export function createSimulationRouter(): Router {
  const router = Router();

  router.get('/status', (_req, res) => {
    res.json({
      engine: 'SUMO / TraCI Companion',
      companionConnected: false,
      status: 'unavailable',
      message:
        'Le compagnon Python SUMO/TraCI n’est pas disponible dans l’environnement Node.js AI Studio. Aucun run microscopique en direct n’est simulé côté serveur.',
    });
  });

  return router;
}
