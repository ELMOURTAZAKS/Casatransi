import type { DatabaseSync } from 'node:sqlite';
import { ensureAppSchema, openSqliteDatabase } from '../../db/sqliteClient.ts';
import { ensureGtfsFeedAvailable } from './gtfsFeedManager.ts';
import { ensureGtfsImported, type GtfsProvenance } from './gtfsImporter.ts';
import type { GtfsValidationReport } from './gtfsValidator.ts';
import { TransportRepository } from './transport.repository.ts';
import { TransportService } from './transport.service.ts';
import { SchedulingService } from '../scheduling/scheduling.service.ts';
import { AnalyticsService } from '../analytics/analytics.service.ts';
import { IncidentsRepository } from '../incidents/incidents.repository.ts';
import { IncidentsService } from '../incidents/incidents.service.ts';

export type GtfsBootstrapPhase =
  | 'initializing'
  | 'downloading'
  | 'importing'
  | 'ready'
  | 'unavailable';

export interface GtfsRuntimeState {
  phase: GtfsBootstrapPhase;
  ready: boolean;
  message: string;
  error: string | null;
  feedZipPath: string;
  sqlitePath: string;
  downloadedNow: boolean;
  fromCache: boolean;
  provenance: GtfsProvenance | null;
  validation: GtfsValidationReport | null;
  db: DatabaseSync | null;
  transportService: TransportService | null;
  schedulingService: SchedulingService | null;
  analyticsService: AnalyticsService | null;
  incidentsService: IncidentsService | null;
}

export class GtfsBootstrapManager {
  private readonly feedZipPath: string;
  private readonly provenancePath: string;
  private readonly sqlitePath: string;
  private state: GtfsRuntimeState;
  private activePromise: Promise<GtfsRuntimeState> | null = null;

  constructor(options: {
    feedZipPath: string;
    provenancePath: string;
    sqlitePath: string;
  }) {
    this.feedZipPath = options.feedZipPath;
    this.provenancePath = options.provenancePath;
    this.sqlitePath = options.sqlitePath;
    this.state = {
      phase: 'initializing',
      ready: false,
      message: 'Initialisation du flux GTFS Casablanca en cours…',
      error: null,
      feedZipPath: options.feedZipPath,
      sqlitePath: options.sqlitePath,
      downloadedNow: false,
      fromCache: false,
      provenance: null,
      validation: null,
      db: null,
      transportService: null,
      schedulingService: null,
      analyticsService: null,
      incidentsService: null,
    };
  }

  getState(): GtfsRuntimeState {
    return this.state;
  }

  start(): Promise<GtfsRuntimeState> {
    if (this.activePromise) return this.activePromise;
    this.activePromise = this.runBootstrap();
    return this.activePromise;
  }

  async retry(): Promise<GtfsRuntimeState> {
    if (
      this.state.phase === 'downloading' ||
      this.state.phase === 'importing'
    ) {
      return this.activePromise ?? this.runBootstrap();
    }
    this.activePromise = this.runBootstrap();
    return this.activePromise;
  }

  private async runBootstrap(): Promise<GtfsRuntimeState> {
    try {
      this.state = {
        ...this.state,
        phase: 'downloading',
        ready: false,
        error: null,
        message: 'Vérification ou téléchargement automatique du GTFS Casablanca…',
      };

      const feedResult = await ensureGtfsFeedAvailable({
        feedZipPath: this.feedZipPath,
        provenancePath: this.provenancePath,
      });

      this.state = {
        ...this.state,
        phase: 'importing',
        downloadedNow: feedResult.downloadedNow,
        provenance: feedResult.provenance,
        message: 'Extraction et indexation SQLite via node-gtfs…',
      };

      const importResult = await ensureGtfsImported({
        feedZipPath: feedResult.feedZipPath,
        provenancePath: feedResult.provenancePath,
        sqlitePath: this.sqlitePath,
      });

      const db = openSqliteDatabase(this.sqlitePath);
      ensureAppSchema(db);
      const incidentsRepo = new IncidentsRepository(db);
      const incidentsService = new IncidentsService(incidentsRepo);
      const transportRepo = new TransportRepository(db);
      const transportService = new TransportService(transportRepo);
      const schedulingService = new SchedulingService(db, transportService, incidentsRepo);
      const analyticsService = new AnalyticsService(
        db,
        transportService,
        schedulingService,
        incidentsRepo
      );

      this.state = {
        phase: 'ready',
        ready: true,
        message: 'Catalogue GTFS Casablanca indexé et prêt.',
        error: null,
        feedZipPath: this.feedZipPath,
        sqlitePath: this.sqlitePath,
        downloadedNow: feedResult.downloadedNow,
        fromCache: importResult.fromCache,
        provenance: importResult.provenance,
        validation: importResult.validation,
        db,
        transportService,
        schedulingService,
        analyticsService,
        incidentsService,
      };
      return this.state;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.state = {
        ...this.state,
        phase: 'unavailable',
        ready: false,
        error: msg,
        message: `Flux GTFS Casablanca indisponible : ${msg}`,
        db: null,
        transportService: null,
        schedulingService: null,
        analyticsService: null,
        incidentsService: null,
      };
      return this.state;
    }
  }
}
