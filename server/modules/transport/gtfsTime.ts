/**
 * Parses GTFS HH:MM:SS timestamps, preserving overnight service times >= 24:00:00
 * (e.g., 25:15:00 -> 90900 seconds after service day 00:00:00).
 */
export function parseGtfsTimeSec(raw: string | undefined | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const match = /^(\d{1,2}):([0-5]\d):([0-5]\d)$/.exec(trimmed);
  if (!match) return null;
  const hours = Number.parseInt(match[1], 10);
  const minutes = Number.parseInt(match[2], 10);
  const seconds = Number.parseInt(match[3], 10);
  if (!Number.isFinite(hours) || hours < 0 || hours > 47) return null;
  return hours * 3600 + minutes * 60 + seconds;
}

/**
 * Formats seconds since service day 00:00:00 into GTFS HH:MM:SS (retaining >= 24:00:00).
 */
export function formatSecToGtfsTime(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatSecToDisplayHM(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const h = Math.floor(safe / 3600) % 24;
  const m = Math.floor((safe % 3600) / 60);
  const isNextDay = Math.floor(safe / 3600) >= 24;
  const base = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return isNextDay ? `${base} (+1j)` : base;
}

/**
 * Checks whether a GTFS calendar date (YYYYMMDD) matches an ISO date (YYYY-MM-DD).
 */
export function toGtfsDateCompact(isoDate: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  return `${match[1]}${match[2]}${match[3]}`;
}

export function getIsoWeekdayIndex(isoDate: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(dt.getTime())) return null;
  return dt.getUTCDay(); // 0=Sunday .. 6=Saturday
}

function normalizeToCompact(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[^0-9]/g, '');
  return /^\d{8}$/.test(digits) ? digits : null;
}

export function isIsoDateWithinGtfsRange(
  isoDate: string,
  validFrom: string | null | undefined,
  validUntil: string | null | undefined
): boolean {
  const target = normalizeToCompact(isoDate);
  const start = normalizeToCompact(validFrom);
  const end = normalizeToCompact(validUntil);
  if (!target || !start || !end) return false;
  return target >= start && target <= end;
}

export function formatCompactDateFr(raw: string | null | undefined): string {
  const compact = normalizeToCompact(raw);
  if (!compact) return raw ?? '—';
  return `${compact.slice(6, 8)}/${compact.slice(4, 6)}/${compact.slice(0, 4)}`;
}
