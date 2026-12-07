import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import test from 'node:test';
import { createApiAppAsync } from '../server.ts';
import { loadServerConfig, resolveWritableDataDir } from './config/env.ts';
import { PredictionAdapter } from './modules/prediction/prediction.adapter.ts';
import {
  inspectZipAndBuildProvenance,
  isAllowedGtfsSourceUrl,
} from './modules/transport/gtfsFeedManager.ts';

async function startTestServer(app: http.RequestListener): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}

test('Zero-config defaults resolve writable local GTFS paths and allowlist only HTTPS official Casablanca repositories', () => {
  const writableDir = resolveWritableDataDir();
  assert.ok(fs.existsSync(writableDir));

  const cfg = loadServerConfig();
  assert.ok(cfg.gtfsFeedPath.endsWith('casabus-gtfs.zip'));
  assert.ok(cfg.gtfsSqlitePath.endsWith('casabus-gtfs.sqlite'));

  assert.equal(
    isAllowedGtfsSourceUrl('https://raw.githubusercontent.com/SpaghettDev/CasaTransport-GTFS/master/gtfs-bus/gtfs-bus.zip'),
    true
  );
  assert.equal(
    isAllowedGtfsSourceUrl('https://api.mobilitydatabase.org/v1/gtfs_feeds/mdb-3463'),
    true
  );
  assert.equal(isAllowedGtfsSourceUrl('http://raw.githubusercontent.com/foo/bar.zip'), false);
  assert.equal(isAllowedGtfsSourceUrl('https://169.254.169.254/latest/meta-data'), false);

  const zipBytes = fs.readFileSync(cfg.gtfsFeedPath);
  const { sha256, provenance } = inspectZipAndBuildProvenance(
    zipBytes,
    'https://raw.githubusercontent.com/SpaghettDev/CasaTransport-GTFS/master/gtfs-bus/gtfs-bus.zip'
  );
  assert.equal(sha256.length, 64);
  assert.equal(provenance.mobilityDatabaseFeedId, 'mdb-3463');
});

test('Express API serves complete 62-route Casablanca GTFS catalog via node-gtfs, analytics, animation, and optional prediction status', async () => {
  const { app } = await createApiAppAsync({ xgboostServiceUrl: null });
  const srv = await startTestServer(app);

  try {
    // 1. Health & Meta
    const healthRes = await fetch(`${srv.baseUrl}/api/v1/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as {
      ok: boolean;
      zeroConfigMode: boolean;
      gtfsReady: boolean;
      gtfsRoutesCount: number;
    };
    assert.equal(health.ok, true);
    assert.equal(health.zeroConfigMode, true);
    assert.equal(health.gtfsReady, true);
    assert.equal(health.gtfsRoutesCount, 62);

    // 2. Complete catalog (62 lines) + search
    const linesRes = await fetch(`${srv.baseUrl}/api/v1/transport/lines`);
    assert.equal(linesRes.status, 200);
    const linesBody = (await linesRes.json()) as { totalCatalogCount: number; lines: { routeId: string }[] };
    assert.equal(linesBody.totalCatalogCount, 62);
    assert.equal(linesBody.lines.length, 62);

    const searchRes = await fetch(`${srv.baseUrl}/api/v1/transport/lines?search=A%C3%A9roport`);
    const searchBody = (await searchRes.json()) as { lines: { routeId: string }[] };
    assert.ok(searchBody.lines.some((l) => l.routeId === 'L001'));

    // 3. Line intelligence detail for non-demo route L001
    const l001Res = await fetch(`${srv.baseUrl}/api/v1/transport/lines/L001`);
    assert.equal(l001Res.status, 200);
    const l001 = (await l001Res.json()) as {
      patterns: { patternId: string; stops: { observedSegmentAvgSec: null; scheduledToTerminalSec: number }[] }[];
      dataHonesty: { observedHistoricalAvailable: boolean };
    };
    assert.ok(l001.patterns.length >= 2);
    assert.equal(l001.dataHonesty.observedHistoricalAvailable, false);
    assert.equal(l001.patterns[0].stops[0].observedSegmentAvgSec, null);
    assert.ok(l001.patterns[0].stops[0].scheduledToTerminalSec > 0);

    // 4. Scheduled animation explicitly labeled non-GPS
    const animRes = await fetch(`${srv.baseUrl}/api/v1/scheduling/animation/vehicles?lineId=L139&clockSec=30600`);
    assert.equal(animRes.status, 200);
    const anim = (await animRes.json()) as {
      sourceKind: string;
      vehicles: { sourceKind: string; isLiveGps: boolean; isSimulatedSumo: boolean }[];
    };
    assert.equal(anim.sourceKind, 'scheduled_gtfs_animation');
    assert.ok(anim.vehicles.length > 0);
    assert.equal(anim.vehicles[0].isLiveGps, false);
    assert.equal(anim.vehicles[0].isSimulatedSumo, false);

    // 5. ECharts analytics endpoints
    const strRes = await fetch(`${srv.baseUrl}/api/v1/analytics/lines/L139/stringline`);
    assert.equal(strRes.status, 200);
    const strData = (await strRes.json()) as { trips: unknown[]; sourceKind: string };
    assert.equal(strData.sourceKind, 'scheduled_gtfs_only');
    assert.ok(strData.trips.length > 0);

    const profRes = await fetch(`${srv.baseUrl}/api/v1/analytics/lines/L139/travel-profile`);
    assert.equal(profRes.status, 200);
    const profData = (await profRes.json()) as { observedHistoricalAvailable: boolean; stops: unknown[] };
    assert.equal(profData.observedHistoricalAvailable, false);
    assert.ok(profData.stops.length > 10);

    // 6. Telemetry & optional Prediction honesty + public model investigation
    const telRes = await fetch(`${srv.baseUrl}/api/v1/telemetry/availability`);
    const tel = (await telRes.json()) as { avlFeedConnected: boolean };
    assert.equal(tel.avlFeedConnected, false);

    const predRes = await fetch(`${srv.baseUrl}/api/v1/prediction/status`);
    const pred = (await predRes.json()) as {
      available: boolean;
      serviceRequired: boolean;
      models: { id: string; status: string }[];
      publicModelInvestigation: { source: string; compatibleWithCasablancaCFull: boolean }[];
    };
    assert.equal(pred.available, false);
    assert.equal(pred.serviceRequired, false);
    assert.equal(pred.models.length, 3);
    assert.ok(pred.models.every((m) => m.status === 'unavailable'));
    assert.ok(pred.publicModelInvestigation.length >= 3);
    assert.ok(pred.publicModelInvestigation.every((p) => p.compatibleWithCasablancaCFull === false));

    // 7. Input validation rejects malformed lineId
    const badRes = await fetch(`${srv.baseUrl}/api/v1/transport/lines/bad$id`);
    assert.equal(badRes.status, 400);
  } finally {
    await srv.close();
  }
});

test('PredictionAdapter integrates with external Python FastAPI endpoint when available and rejects invalid payloads', async () => {
  const mockFastApiHandler: http.RequestListener = (req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ loaded_models: ['next_real_only_C_full', 'terminal_C_full'] }));
      return;
    }
    if (req.url === '/v1/predict/eta' && req.method === 'POST') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          available: true,
          modelId: 'next_real_only_C_full',
          modelVersion: 'xgb-c-full-1.2',
          nextStopEtaSec: 185,
          terminalEtaSec: 1140,
        })
      );
      return;
    }
    res.writeHead(404).end();
  };

  const srv = await startTestServer(mockFastApiHandler);
  try {
    const adapter = new PredictionAdapter(srv.baseUrl, 1500);
    const status = await adapter.getStatus();
    assert.equal(status.endpointConfigured, true);
    assert.equal(status.serviceRequired, false);
    assert.equal(status.serviceReachable, true);
    assert.equal(status.available, true);
    assert.equal(status.models.find((m) => m.id === 'next_real_only_C_full')?.status, 'online');
    assert.equal(status.models.find((m) => m.id === 'next_synthetic_only_C_full')?.status, 'unavailable');

    const pred = await adapter.predictEta({
      routeId: 'L139',
      patternId: 'L139_dir0_v1',
      currentStopId: '1642357490',
      asOfSec: 30600,
      modelScope: 'both',
    });
    assert.equal(pred.available, true);
    assert.equal(pred.source, 'XGBoost FastAPI');
    assert.equal(pred.nextStopEtaSec, 185);
    assert.equal(pred.terminalEtaSec, 1140);
  } finally {
    await srv.close();
  }
});

test('Overview, empty-date no-fallback, trip detail, and incidents CRUD persist across SQLite reopen', async () => {
  const cfg = loadServerConfig();
  const tempDir = fs.mkdtempSync('/tmp/casatransit-int-');
  const tempDb = `${tempDir}/casabus-test.sqlite`;
  fs.copyFileSync(cfg.gtfsSqlitePath, tempDb);

  try {
    const ctx1 = await createApiAppAsync({
      feedZipPath: cfg.gtfsFeedPath,
      provenancePath: cfg.gtfsProvenancePath,
      sqlitePath: tempDb,
      xgboostServiceUrl: null,
    });
    const srv1 = await startTestServer(ctx1.app);
    let createdIncidentId = '';

    try {
      // 1. Overview on valid historical weekday (2026-06-24)
      const ovValidRes = await fetch(`${srv1.baseUrl}/api/v1/analytics/overview?date=2026-06-24&clockSec=30600`);
      assert.equal(ovValidRes.status, 200);
      const ovValid = (await ovValidRes.json()) as {
        activeServiceIds: string[];
        kpis: { totalRoutesCount: number; scheduledTripsCount: number; activeTripsAtClockCount: number };
        feedValidity: { isWithinFeedValidity: boolean };
        telemetryStatus: { available: boolean };
        lines: unknown[];
      };
      assert.equal(ovValid.feedValidity.isWithinFeedValidity, true);
      assert.deepEqual(ovValid.activeServiceIds, ['SVC_WEEKDAY']);
      assert.equal(ovValid.kpis.totalRoutesCount, 62);
      assert.equal(ovValid.lines.length, 62);
      assert.ok(ovValid.kpis.scheduledTripsCount > 1000);
      assert.ok(ovValid.kpis.activeTripsAtClockCount > 10);
      assert.equal(ovValid.telemetryStatus.available, false);

      // 2. Overview on expired date (2026-12-07) must return 0 services and NEVER fall back to weekday
      const ovEmptyRes = await fetch(`${srv1.baseUrl}/api/v1/analytics/overview?date=2026-12-07&clockSec=30600`);
      assert.equal(ovEmptyRes.status, 200);
      const ovEmpty = (await ovEmptyRes.json()) as {
        activeServiceIds: string[];
        kpis: { scheduledTripsCount: number; activeTripsAtClockCount: number };
        feedValidity: { isWithinFeedValidity: boolean };
      };
      assert.equal(ovEmpty.feedValidity.isWithinFeedValidity, false);
      assert.deepEqual(ovEmpty.activeServiceIds, []);
      assert.equal(ovEmpty.kpis.scheduledTripsCount, 0);
      assert.equal(ovEmpty.kpis.activeTripsAtClockCount, 0);

      // Empty date on scheduled animation must also return 0 vehicles
      const animEmptyRes = await fetch(
        `${srv1.baseUrl}/api/v1/scheduling/animation/vehicles?lineId=L139&date=2026-12-07&clockSec=30600`
      );
      const animEmpty = (await animEmptyRes.json()) as { serviceIdsUsed: string[]; vehicles: unknown[] };
      assert.deepEqual(animEmpty.serviceIdsUsed, []);
      assert.equal(animEmpty.vehicles.length, 0);

      // 3. Trip detail endpoint from active L139 vehicle
      const animRes = await fetch(
        `${srv1.baseUrl}/api/v1/scheduling/animation/vehicles?lineId=L139&date=2026-06-24&clockSec=30600`
      );
      const anim = (await animRes.json()) as { vehicles: { tripId: string }[] };
      assert.ok(anim.vehicles.length > 0);
      const sampleTripId = anim.vehicles[0].tripId;

      const tripRes = await fetch(
        `${srv1.baseUrl}/api/v1/scheduling/trips/${encodeURIComponent(sampleTripId)}?clockSec=30600`
      );
      assert.equal(tripRes.status, 200);
      const tripDetail = (await tripRes.json()) as {
        tripId: string;
        routeId: string;
        stopTimes: unknown[];
        telemetryHonesty: { telemetryAvailable: boolean };
      };
      assert.equal(tripDetail.tripId, sampleTripId);
      assert.equal(tripDetail.routeId, 'L139');
      assert.ok(tripDetail.stopTimes.length > 5);
      assert.equal(tripDetail.telemetryHonesty.telemetryAvailable, false);

      // 4. Incidents CRUD + lifecycle
      const list0Res = await fetch(`${srv1.baseUrl}/api/v1/incidents`);
      const list0 = (await list0Res.json()) as { incidents: unknown[] };
      assert.equal(list0.incidents.length, 0);

      const createRes = await fetch(`${srv1.baseUrl}/api/v1/incidents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Ralentissement Boulevard Zerktouni',
          description: 'Travaux de voirie signalés sur le corridor L001.',
          severity: 'warning',
          category: 'corridor_delay',
          routeId: 'L001',
          tripId: sampleTripId,
          serviceDate: '2026-06-24',
          reportedAtSec: 30600,
        }),
      });
      assert.equal(createRes.status, 201);
      const created = (await createRes.json()) as { id: string; status: string };
      createdIncidentId = created.id;
      assert.equal(created.status, 'open');

      const ackRes = await fetch(`${srv1.baseUrl}/api/v1/incidents/${createdIncidentId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'acknowledged', summary: 'Pris en charge par le poste' }),
      });
      assert.equal(ackRes.status, 200);
      const acked = (await ackRes.json()) as { status: string };
      assert.equal(acked.status, 'acknowledged');

      const noteRes = await fetch(`${srv1.baseUrl}/api/v1/incidents/${createdIncidentId}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: 'Déviation temporaire annoncée aux conducteurs.' }),
      });
      assert.equal(noteRes.status, 201);
    } finally {
      await srv1.close();
    }

    // Reopen against same SQLite file to verify persistence across reloads/restarts
    const ctx2 = await createApiAppAsync({
      feedZipPath: cfg.gtfsFeedPath,
      provenancePath: cfg.gtfsProvenancePath,
      sqlitePath: tempDb,
      xgboostServiceUrl: null,
    });
    const srv2 = await startTestServer(ctx2.app);
    try {
      const checkRes = await fetch(`${srv2.baseUrl}/api/v1/incidents/${createdIncidentId}`);
      assert.equal(checkRes.status, 200);
      const reloaded = (await checkRes.json()) as {
        id: string;
        status: string;
        notes: { body: string }[];
      };
      assert.equal(reloaded.status, 'acknowledged');
      assert.equal(reloaded.notes.length, 1);
      assert.match(reloaded.notes[0].body, /Déviation temporaire/);
    } finally {
      await srv2.close();
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
