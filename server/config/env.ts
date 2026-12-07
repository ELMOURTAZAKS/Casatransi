import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

export interface ServerConfig {
  port: number;
  nodeEnv: string;
  writableDataDir: string;
  gtfsFeedPath: string;
  gtfsProvenancePath: string;
  gtfsSqlitePath: string;
  xgboostServiceUrl: string | null;
  xgboostServiceTimeoutMs: number;
}

const BLOCKED_METADATA_HOSTS = new Set([
  '169.254.169.254',
  'metadata.google.internal',
  'metadata',
]);

/**
 * Validates that an outbound external service URL uses http/https,
 * carries no embedded credentials, and does not target cloud metadata endpoints.
 */
export function validateOutboundServiceUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }
  if (parsed.username || parsed.password) {
    return null;
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    BLOCKED_METADATA_HOSTS.has(hostname) ||
    hostname.startsWith('169.254.')
  ) {
    return null;
  }
  return parsed.toString().replace(/\/+$/, '');
}

export function isDirectoryWritable(dirPath: string): boolean {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    const probeFile = path.join(dirPath, `.casatransit-write-probe-${process.pid}-${Date.now()}`);
    fs.writeFileSync(probeFile, 'ok');
    fs.unlinkSync(probeFile);
    return true;
  } catch {
    return false;
  }
}

export function resolveWritableDataDir(rootDir = process.cwd()): string {
  const candidates = [
    path.resolve(rootDir, 'server/data'),
    path.join(os.tmpdir(), 'casatransit-data'),
  ];
  for (const dir of candidates) {
    if (isDirectoryWritable(dir)) {
      return dir;
    }
  }
  return path.join(os.tmpdir(), 'casatransit-data');
}

function resolveWritableFilePath(
  configuredPath: string | undefined,
  fallbackRelative: string,
  rootDir: string,
  writableDataDir: string
): string {
  if (configuredPath && configuredPath.trim()) {
    const resolved = path.resolve(rootDir, configuredPath.trim());
    if (isDirectoryWritable(path.dirname(resolved))) {
      return resolved;
    }
  }
  const fallback = path.join(writableDataDir, fallbackRelative);
  fs.mkdirSync(path.dirname(fallback), { recursive: true });
  return fallback;
}

export function loadServerConfig(rootDir = process.cwd()): ServerConfig {
  const portRaw = Number.parseInt(process.env.PORT ?? '3000', 10);
  const timeoutRaw = Number.parseInt(process.env.XGBOOST_SERVICE_TIMEOUT_MS ?? '2500', 10);
  const writableDataDir = resolveWritableDataDir(rootDir);

  return {
    port: Number.isFinite(portRaw) && portRaw > 0 ? portRaw : 3000,
    nodeEnv: process.env.NODE_ENV ?? 'development',
    writableDataDir,
    gtfsFeedPath: resolveWritableFilePath(
      process.env.GTFS_FEED_PATH,
      path.join('gtfs', 'casabus-gtfs.zip'),
      rootDir,
      writableDataDir
    ),
    gtfsProvenancePath: resolveWritableFilePath(
      process.env.GTFS_PROVENANCE_PATH,
      path.join('gtfs', 'provenance.json'),
      rootDir,
      writableDataDir
    ),
    gtfsSqlitePath: resolveWritableFilePath(
      process.env.GTFS_SQLITE_PATH,
      'casabus-gtfs.sqlite',
      rootDir,
      writableDataDir
    ),
    xgboostServiceUrl: validateOutboundServiceUrl(process.env.XGBOOST_SERVICE_URL),
    xgboostServiceTimeoutMs:
      Number.isFinite(timeoutRaw) && timeoutRaw >= 250 && timeoutRaw <= 15000
        ? timeoutRaw
        : 2500,
  };
}
