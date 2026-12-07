import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { loadServerConfig } from './server/config/env.ts';
import { GtfsBootstrapManager } from './server/modules/transport/gtfsBootstrap.ts';
import { createTransportRouter } from './server/modules/transport/transport.routes.ts';
import { createSchedulingRouter } from './server/modules/scheduling/scheduling.routes.ts';
import { createTelemetryRouter } from './server/modules/telemetry/telemetry.routes.ts';
import { PredictionAdapter } from './server/modules/prediction/prediction.adapter.ts';
import { createPredictionRouter } from './server/modules/prediction/prediction.routes.ts';
import { createAnalyticsRouter } from './server/modules/analytics/analytics.routes.ts';
import { createSimulationRouter } from './server/modules/simulation/simulation.routes.ts';
import { createOptimizationRouter } from './server/modules/optimization/optimization.routes.ts';
import { createIncidentsRouter } from './server/modules/incidents/incidents.routes.ts';

export interface BackendContext {
  app: express.Express;
  bootstrap: GtfsBootstrapManager;
  bootstrapPromise: Promise<void>;
  predictionAdapter: PredictionAdapter;
}

export function createApiApp(options?: {
  feedZipPath?: string;
  provenancePath?: string;
  sqlitePath?: string;
  xgboostServiceUrl?: string | null;
  xgboostServiceTimeoutMs?: number;
}): BackendContext {
  const cfg = loadServerConfig();
  const feedZipPath = options?.feedZipPath ?? cfg.gtfsFeedPath;
  const provenancePath = options?.provenancePath ?? cfg.gtfsProvenancePath;
  const sqlitePath = options?.sqlitePath ?? cfg.gtfsSqlitePath;

  const bootstrap = new GtfsBootstrapManager({
    feedZipPath,
    provenancePath,
    sqlitePath,
  });
  const bootstrapPromise = bootstrap.start().then(() => undefined);

  const predictionAdapter = new PredictionAdapter(
    options?.xgboostServiceUrl !== undefined ? options.xgboostServiceUrl : cfg.xgboostServiceUrl,
    options?.xgboostServiceTimeoutMs ?? cfg.xgboostServiceTimeoutMs
  );

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/v1/health', (_req, res) => {
    const st = bootstrap.getState();
    res.json({
      ok: true,
      runtime: 'node-express-nodegtfs',
      zeroConfigMode: true,
      gtfsStatus: st.phase,
      gtfsReady: st.ready,
      gtfsMessage: st.message,
      gtfsError: st.error,
      gtfsDatasetId: st.provenance?.datasetId ?? 'casabus-gtfs-mdb-3463',
      gtfsRoutesCount: st.validation?.counts.routes ?? 0,
      gtfsFromCache: st.fromCache,
      gtfsDownloadedNow: st.downloadedNow,
      xgboostOptionalConfigured: Boolean(
        options?.xgboostServiceUrl !== undefined
          ? options.xgboostServiceUrl
          : cfg.xgboostServiceUrl
      ),
      serverTimestampIso: new Date().toISOString(),
    });
  });

  app.use(
    '/api/v1/transport',
    createTransportRouter(() => bootstrap.getState(), bootstrap)
  );
  app.use(
    '/api/v1/scheduling',
    createSchedulingRouter(() => bootstrap.getState())
  );
  app.use('/api/v1/telemetry', createTelemetryRouter());
  app.use('/api/v1/prediction', createPredictionRouter(predictionAdapter));
  app.use(
    '/api/v1/analytics',
    createAnalyticsRouter(() => bootstrap.getState())
  );
  app.use(
    '/api/v1/incidents',
    createIncidentsRouter(() => bootstrap.getState())
  );
  app.use('/api/v1/simulation', createSimulationRouter());
  app.use('/api/v1/optimization', createOptimizationRouter());

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  return {
    app,
    bootstrap,
    bootstrapPromise,
    predictionAdapter,
  };
}

export async function createApiAppAsync(options?: {
  feedZipPath?: string;
  provenancePath?: string;
  sqlitePath?: string;
  xgboostServiceUrl?: string | null;
  xgboostServiceTimeoutMs?: number;
}): Promise<BackendContext> {
  const ctx = createApiApp(options);
  await ctx.bootstrapPromise;
  return ctx;
}

async function startServer() {
  const cfg = loadServerConfig();
  const { app, bootstrapPromise } = createApiApp();
  const rootDir = path.dirname(fileURLToPath(import.meta.url));
  const isProd = cfg.nodeEnv === 'production' && fs.existsSync(path.join(rootDir, 'dist', 'index.html'));

  if (isProd) {
    const distDir = path.join(rootDir, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(cfg.port, '0.0.0.0', () => {
    console.log(
      `CasaTransit server listening on http://0.0.0.0:${cfg.port} (${isProd ? 'production' : 'development'}) | dataDir=${cfg.writableDataDir}`
    );
  });

  bootstrapPromise.catch((err) => {
    console.error('Background GTFS bootstrap error:', err);
  });
}

const isEntrypoint =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  startServer().catch((err) => {
    console.error('Failed to start CasaTransit server:', err);
    process.exit(1);
  });
}
