export function formatSecondsToHMS(totalSec: number): string {
  const clamped = Math.max(0, Math.round(totalSec));
  const h = Math.floor(clamped / 3600) % 24;
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatSecondsToHM(totalSec: number): string {
  const clamped = Math.max(0, Math.round(totalSec));
  const h = Math.floor(clamped / 3600) % 24;
  const m = Math.floor((clamped % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function parseHMToSeconds(hm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 3600 + m * 60;
}

export function formatDeviationSec(deviationSec: number): string {
  const abs = Math.abs(Math.round(deviationSec));
  const mins = Math.floor(abs / 60);
  const secs = abs % 60;
  const sign = deviationSec >= 0 ? '+' : '−';
  if (mins === 0) return `${sign}${secs} s`;
  if (secs === 0) return `${sign}${mins} min`;
  return `${sign}${mins}m ${String(secs).padStart(2, '0')}s`;
}

export function formatFreshness(ageSec: number): string {
  if (ageSec < 0) return 'En attente';
  if (ageSec < 60) return `il y a ${Math.round(ageSec)} s`;
  const mins = Math.floor(ageSec / 60);
  return `il y a ${mins} min`;
}

export function formatDurationMinSec(totalSec: number): string {
  const clamped = Math.max(0, Math.round(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  if (mins === 0) return `${secs} s`;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}
