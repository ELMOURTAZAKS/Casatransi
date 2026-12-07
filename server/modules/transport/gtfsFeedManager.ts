import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import AdmZip from 'adm-zip';
import { parse as parseCsv } from 'csv-parse/sync';
import type { GtfsProvenance } from './gtfsImporter.ts';

const ALLOWED_GTFS_HOSTS = new Set([
  'raw.githubusercontent.com',
  'github.com',
  'api.github.com',
  'api.mobilitydatabase.org',
  'files.mobilitydatabase.org',
  'storage.googleapis.com',
]);

const PRIMARY_CASABUS_ZIP_URL =
  'https://raw.githubusercontent.com/SpaghettDev/CasaTransport-GTFS/master/gtfs-bus/gtfs-bus.zip';
const GITHUB_DIR_DISCOVERY_URL =
  'https://api.github.com/repos/SpaghettDev/CasaTransport-GTFS/contents/gtfs-bus';
const MOBILITY_DB_FEED_URL =
  'https://api.mobilitydatabase.org/v1/gtfs_feeds/mdb-3463';

const MAX_ZIP_BYTES = 50 * 1024 * 1024;
const REQUIRED_GTFS_FILES = ['routes.txt', 'stops.txt', 'trips.txt', 'stop_times.txt'];

export function isAllowedGtfsSourceUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' &&
      !parsed.username &&
      !parsed.password &&
      ALLOWED_GTFS_HOSTS.has(parsed.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

function formatCompactGtfsDate(raw: string | undefined): string {
  const digits = (raw ?? '').replace(/[^0-9]/g, '');
  if (digits.length === 8) {
    return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
  }
  return '';
}

export function inspectZipAndBuildProvenance(
  zipBuffer: Buffer,
  sourceUrl: string
): { sha256: string; provenance: GtfsProvenance } {
  if (zipBuffer.length < 22 || zipBuffer[0] !== 0x50 || zipBuffer[1] !== 0x4b) {
    throw new Error('Archive téléchargée invalide (en-tête ZIP absent).');
  }

  const zip = new AdmZip(zipBuffer);
  const entryNames = new Set(zip.getEntries().map((e) => e.entryName));
  for (const reqFile of REQUIRED_GTFS_FILES) {
    if (!entryNames.has(reqFile)) {
      throw new Error(`Archive GTFS incomplète : fichier obligatoire ${reqFile} manquant.`);
    }
  }

  const parseEntry = (name: string): Record<string, string>[] => {
    const entry = zip.getEntry(name);
    if (!entry) return [];
    return parseCsv(entry.getData().toString('utf-8'), {
      columns: true,
      skip_empty_lines: true,
      bom: true,
      trim: true,
    }) as Record<string, string>[];
  };

  const feedInfo = parseEntry('feed_info.txt')[0];
  const calendars = parseEntry('calendar.txt');
  const agencies = parseEntry('agency.txt');

  const startDates = calendars
    .map((c) => formatCompactGtfsDate(c.start_date))
    .filter(Boolean)
    .sort();
  const endDates = calendars
    .map((c) => formatCompactGtfsDate(c.end_date))
    .filter(Boolean)
    .sort();

  const validFrom =
    formatCompactGtfsDate(feedInfo?.feed_start_date) || startDates[0] || 'Non spécifié';
  const validUntil =
    formatCompactGtfsDate(feedInfo?.feed_end_date) ||
    endDates[endDates.length - 1] ||
    'Non spécifié';

  const sha256 = crypto.createHash('sha256').update(zipBuffer).digest('hex');

  const provenance: GtfsProvenance = {
    datasetId: 'casabus-gtfs-mdb-3463',
    title: 'Casablanca Bus GTFS (CasaBus / Alsa)',
    sourceRepository: 'https://github.com/SpaghettDev/CasaTransport-GTFS',
    downloadUrl: sourceUrl,
    mobilityDatabaseFeedId: 'mdb-3463',
    mobilityDatabaseUrl: 'https://mobilitydatabase.org/feeds/gtfs/mdb-3463/map',
    publisherName: feedInfo?.feed_publisher_name || 'SpaghettDev',
    publisherUrl: feedInfo?.feed_publisher_url || 'https://spaghettdev.me',
    agencyName: agencies[0]?.agency_name
      ? `${agencies[0].agency_name} (CasaBus)`
      : 'Alsa (CasaBus)',
    agencyTimezone: agencies[0]?.agency_timezone || 'Africa/Casablanca',
    repositoryLicense: 'Apache-2.0',
    usageNotes:
      'Export GTFS communautaire maintenu depuis les endpoints publics CasaBus. Des anomalies amont existent entre 22h00 et 04h00 GMT+1 ; la validation locale signale explicitement les courses non monotones.',
    feedVersion: feedInfo?.feed_version || '1.0',
    validFrom,
    validUntil,
    downloadedAtIso: new Date().toISOString(),
    sha256,
    canonicalMobilityDataValidatorExecuted: false,
    canonicalValidatorNote:
      'Validation structurelle TypeScript + node-gtfs exécutée ; validateur canonique Java MobilityData indisponible (JRE absent).',
  };

  return { sha256, provenance };
}

async function discoverCandidateArchiveUrls(timeoutMs = 10000): Promise<string[]> {
  const candidates: string[] = [PRIMARY_CASABUS_ZIP_URL];

  try {
    const ghRes = await fetch(GITHUB_DIR_DISCOVERY_URL, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'CasaTransit-GTFS-Loader' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (ghRes.ok) {
      const items = (await ghRes.json()) as { name?: string; download_url?: string }[];
      for (const item of items) {
        if (
          item.name?.endsWith('.zip') &&
          item.download_url &&
          isAllowedGtfsSourceUrl(item.download_url) &&
          !candidates.includes(item.download_url)
        ) {
          candidates.push(item.download_url);
        }
      }
    }
  } catch {
    // Continue with remaining discovery sources
  }

  try {
    const mdbRes = await fetch(MOBILITY_DB_FEED_URL, {
      headers: { Accept: 'application/json', 'User-Agent': 'CasaTransit-GTFS-Loader' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (mdbRes.ok) {
      const meta = (await mdbRes.json()) as {
        latest_dataset?: { hosted_url?: string };
        source_info?: { producer_url?: string };
      };
      for (const maybeUrl of [
        meta.latest_dataset?.hosted_url,
        meta.source_info?.producer_url,
      ]) {
        if (
          maybeUrl &&
          isAllowedGtfsSourceUrl(maybeUrl) &&
          !candidates.includes(maybeUrl)
        ) {
          candidates.push(maybeUrl);
        }
      }
    }
  } catch {
    // Non-fatal fallback
  }

  return candidates;
}

/**
 * Ensures the actual Casablanca GTFS archive and provenance metadata exist on disk.
 * Automatically downloads from SpaghettDev/CasaTransport-GTFS or MobilityDatabase mdb-3463
 * when missing or corrupted, without requiring manual env configuration.
 */
export async function ensureGtfsFeedAvailable(options: {
  feedZipPath: string;
  provenancePath: string;
  downloadTimeoutMs?: number;
}): Promise<{
  feedZipPath: string;
  provenancePath: string;
  provenance: GtfsProvenance;
  downloadedNow: boolean;
}> {
  const timeoutMs = options.downloadTimeoutMs ?? 30000;
  fs.mkdirSync(path.dirname(options.feedZipPath), { recursive: true });
  fs.mkdirSync(path.dirname(options.provenancePath), { recursive: true });

  // 1. Check if valid ZIP already exists on disk
  if (fs.existsSync(options.feedZipPath)) {
    try {
      const existingBytes = fs.readFileSync(options.feedZipPath);
      const { sha256, provenance } = inspectZipAndBuildProvenance(
        existingBytes,
        PRIMARY_CASABUS_ZIP_URL
      );

      if (fs.existsSync(options.provenancePath)) {
        try {
          const parsedProv = JSON.parse(
            fs.readFileSync(options.provenancePath, 'utf-8')
          ) as GtfsProvenance;
          if (parsedProv.sha256 === sha256) {
            return {
              feedZipPath: options.feedZipPath,
              provenancePath: options.provenancePath,
              provenance: parsedProv,
              downloadedNow: false,
            };
          }
        } catch {
          // Regenerate provenance below
        }
      }

      fs.writeFileSync(options.provenancePath, JSON.stringify(provenance, null, 2));
      return {
        feedZipPath: options.feedZipPath,
        provenancePath: options.provenancePath,
        provenance,
        downloadedNow: false,
      };
    } catch {
      // Existing archive is unreadable or corrupted; fall through to automatic re-download
    }
  }

  // 2. Automatically locate & download from verified public Casablanca GTFS repositories
  const candidateUrls = await discoverCandidateArchiveUrls();
  const errors: string[] = [];

  for (const url of candidateUrls) {
    if (!isAllowedGtfsSourceUrl(url)) continue;
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'CasaTransit-GTFS-Loader' },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        errors.push(`${url} -> HTTP ${res.status}`);
        continue;
      }

      const contentLength = Number.parseInt(res.headers.get('content-length') ?? '0', 10);
      if (Number.isFinite(contentLength) && contentLength > MAX_ZIP_BYTES) {
        errors.push(`${url} -> archive trop volumineuse (${contentLength} octets)`);
        continue;
      }

      const arrayBuf = await res.arrayBuffer();
      const zipBuffer = Buffer.from(arrayBuf);
      if (zipBuffer.length > MAX_ZIP_BYTES) {
        errors.push(`${url} -> archive dépasse 50 Mo`);
        continue;
      }

      const { provenance } = inspectZipAndBuildProvenance(zipBuffer, url);

      const tmpZipPath = `${options.feedZipPath}.tmp-${process.pid}-${Date.now()}`;
      const tmpProvPath = `${options.provenancePath}.tmp-${process.pid}-${Date.now()}`;
      fs.writeFileSync(tmpZipPath, zipBuffer);
      fs.writeFileSync(tmpProvPath, JSON.stringify(provenance, null, 2));
      fs.renameSync(tmpZipPath, options.feedZipPath);
      fs.renameSync(tmpProvPath, options.provenancePath);

      return {
        feedZipPath: options.feedZipPath,
        provenancePath: options.provenancePath,
        provenance,
        downloadedNow: true,
      };
    } catch (err) {
      errors.push(`${url} -> ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  throw new Error(
    `Impossible de télécharger automatiquement le flux GTFS Casablanca (${errors.join(' ; ')}).`
  );
}
