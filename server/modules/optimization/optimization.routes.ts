import { Router } from 'express';

export function createOptimizationRouter(): Router {
  const router = Router();

  router.get('/status', (_req, res) => {
    res.json({
      solver: 'OR-Tools CP-SAT Companion',
      companionConnected: false,
      status: 'unavailable',
      message:
        'Le solveur Python OR-Tools CP-SAT n’est pas exécuté dans ce conteneur Node.js. Contrat conservé pour l’intégration Python externe.',
    });
  });

  return router;
}
