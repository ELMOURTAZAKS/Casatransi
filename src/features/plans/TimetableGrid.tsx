import React, { useMemo, useState } from 'react';
import { RouteTag } from '../../design-system/components/RouteTag';
import { formatSecondsToHM, parseHMToSeconds } from '../../lib/timeFormat';
import type { RoutePattern, ScheduledTrip, Stop } from '../../types/transit';

interface TimetableGridProps {
  trips: ScheduledTrip[];
  patterns: RoutePattern[];
  stops: Stop[];
  isDraft: boolean;
  onUpdateTripStart: (tripId: string, newStartSec: number) => void;
}

export const TimetableGrid: React.FC<TimetableGridProps> = ({
  trips,
  patterns,
  stops,
  isDraft,
  onUpdateTripStart,
}) => {
  const activePatterns = useMemo(
    () => patterns.filter((p) => p.status === 'active'),
    [patterns]
  );
  const [patternFilter, setPatternFilter] = useState<string>(activePatterns[0]?.id ?? 'L139_dir1_p7');
  const [editingTripId, setEditingTripId] = useState<string | null>(null);
  const [draftTimeStr, setDraftTimeStr] = useState('');
  const [timeError, setTimeError] = useState<string | null>(null);

  const currentPattern = activePatterns.find((p) => p.id === patternFilter) ?? activePatterns[0];
  const filteredTrips = useMemo(
    () =>
      trips
        .filter((t) => t.patternId === currentPattern?.id)
        .sort((a, b) => a.startSec - b.startSec),
    [trips, currentPattern]
  );

  const commitEdit = (tripId: string) => {
    const parsed = parseHMToSeconds(draftTimeStr);
    if (parsed === null) {
      setTimeError('Format attendu HH:MM (ex. 08:12)');
      return;
    }
    setTimeError(null);
    onUpdateTripStart(tripId, parsed);
    setEditingTripId(null);
  };

  if (!currentPattern) return null;

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white">
      {/* Toolbar */}
      <div className="px-4 py-2.5 border-b border-[#DDE1DE] bg-[#F6F7F5] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <RouteTag lineCode={currentPattern.lineCode} />
          <label className="flex items-center gap-2 text-[12px] text-[#626D71]">
            <span>Parcours :</span>
            <select
              aria-label="Filtrer la grille horaire par parcours"
              value={currentPattern.id}
              onChange={(e) => setPatternFilter(e.target.value)}
              className="h-8 rounded-[10px] border border-[#DDE1DE] bg-white px-2.5 text-[12px] font-medium text-[#20252A]"
            >
              {activePatterns.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} · {p.directionLabelFr}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center gap-3 text-[12px]">
          {timeError && <span className="text-[#B52D3D] font-medium">{timeError}</span>}
          <span className="text-[#626D71]">
            {isDraft
              ? 'Cliquez sur une heure de départ (ligne 1) pour modifier le décalage de la course.'
              : 'Plan publié / archivé en lecture seule — créez un brouillon pour éditer.'}
          </span>
        </div>
      </div>

      {/* Full-width Sticky Timetable Grid */}
      <div className="flex-1 overflow-auto">
        {filteredTrips.length === 0 ? (
          <div className="p-6 text-[13px] text-[#626D71]">
            Aucune course planifiée pour ce parcours dans cette version.
          </div>
        ) : (
          <table className="w-full border-collapse text-[12px]">
            <thead className="sticky top-0 z-20 bg-[#F6F7F5] border-b border-[#DDE1DE]">
              <tr>
                <th className="sticky left-0 z-30 bg-[#F6F7F5] border-r border-[#DDE1DE] px-3 py-2.5 text-left font-semibold text-[#20252A] min-w-[230px]">
                  Arrêt (Séquence)
                </th>
                {filteredTrips.map((trip) => (
                  <th
                    key={trip.id}
                    className="px-3 py-2 text-center border-r border-[#EEF0ED] min-w-[104px]"
                  >
                    <div className="font-mono-tabular font-semibold text-[#20252A]">
                      {trip.id.replace('TRP-', '')}
                    </div>
                    <div className="text-[10px] font-normal text-[#626D71]">
                      {trip.blockId ?? 'Non affecté'}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF0ED]">
              {currentPattern.stops.map((ps, rowIdx) => {
                const stop = stops.find((s) => s.id === ps.stopId);
                const isFirstStop = rowIdx === 0;
                return (
                  <tr key={ps.stopId} className="h-10 hover:bg-[#F6F7F5]">
                    <td className="sticky left-0 z-10 bg-white border-r border-[#DDE1DE] px-3 font-medium text-[#20252A] whitespace-nowrap">
                      <span className="font-mono-tabular text-[#626D71] mr-1.5">
                        {String(ps.sequence).padStart(2, '0')}
                      </span>
                      {stop?.nameFr ?? ps.stopId}
                    </td>
                    {filteredTrips.map((trip) => {
                      const st = trip.stopTimes.find((x) => x.sequence === ps.sequence);
                      const timeSec = st?.scheduledArrivalSec ?? trip.startSec;
                      const isEditing = isFirstStop && editingTripId === trip.id;
                      return (
                        <td
                          key={`${trip.id}-${ps.sequence}`}
                          className={`px-2 text-center border-r border-[#EEF0ED] font-mono-tabular ${
                            isFirstStop && isDraft ? 'bg-[#FFFDF5]' : ''
                          }`}
                        >
                          {isEditing ? (
                            <input
                              type="text"
                              autoFocus
                              value={draftTimeStr}
                              onChange={(e) => setDraftTimeStr(e.target.value)}
                              onBlur={() => commitEdit(trip.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitEdit(trip.id);
                                if (e.key === 'Escape') {
                                  setEditingTripId(null);
                                  setTimeError(null);
                                }
                              }}
                              aria-label={`Nouvelle heure départ ${trip.id}`}
                              className="w-16 h-7 px-1 text-center rounded border border-[#20252A] bg-white text-[12px]"
                            />
                          ) : isFirstStop && isDraft ? (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTripId(trip.id);
                                setDraftTimeStr(formatSecondsToHM(timeSec));
                              }}
                              title="Modifier l'heure de départ"
                              className="px-2 py-1 rounded hover:bg-[#FFF6CD] font-semibold text-[#20252A] underline decoration-dotted underline-offset-2"
                            >
                              {formatSecondsToHM(timeSec)}
                            </button>
                          ) : (
                            <span className="text-[#20252A]">{formatSecondsToHM(timeSec)}</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
