import React, { useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, BusFront, CheckCircle2 } from 'lucide-react';
import { RouteTag } from '../../design-system/components/RouteTag';
import { getRouteColor } from '../../design-system/tokens';
import { validateServicePlan } from '../../lib/scheduleValidation';
import { formatSecondsToHM } from '../../lib/timeFormat';
import type { ServicePlan, VehicleAsset } from '../../types/transit';

interface BlockGanttChartProps {
  plan: ServicePlan;
  fleet: VehicleAsset[];
  isDraft: boolean;
  onAssignVehicle: (blockId: string, vehicleId: string | null) => void;
  onAssignTripToBlock: (tripId: string, blockId: string) => void;
}

export const BlockGanttChart: React.FC<BlockGanttChartProps> = ({
  plan,
  fleet,
  isDraft,
  onAssignVehicle,
  onAssignTripToBlock,
}) => {
  const [selectedBlockId, setSelectedBlockId] = useState<string>(plan.blocks[0]?.id ?? '');
  const [zoomSpanMin, setZoomSpanMin] = useState<90 | 120 | 180>(120);

  const startHourSec = 7 * 3600 + 20 * 60; // 07:20
  const endHourSec = startHourSec + zoomSpanMin * 60;

  const selectedBlock = plan.blocks.find((b) => b.id === selectedBlockId) ?? plan.blocks[0];
  const validationIssues = useMemo(() => validateServicePlan(plan, 300), [plan]);
  const vehicleConflicts = validationIssues.filter(
    (i) => i.category === 'vehicle_assignment' || i.category === 'block_turnaround'
  );

  const timeMarkers: number[] = [];
  for (let t = 7 * 3600 + 30 * 60; t <= endHourSec; t += 15 * 60) {
    timeMarkers.push(t);
  }

  const toPct = (sec: number) =>
    ((sec - startHourSec) / (endHourSec - startHourSec)) * 100;

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white">
      {/* Toolbar */}
      <div className="px-4 py-2.5 border-b border-[#DDE1DE] bg-white/75 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-[12px]">
          <span className="font-semibold text-[#20252A]">
            Graphicage par blocs ({plan.blocks.length} blocs)
          </span>
          <span className="text-[#626D71]">
            Un bloc définit l’enchaînement de travail ; l’affectation véhicule est journalière.
          </span>
        </div>

        <div className="inline-flex items-center gap-1 rounded-[10px] bg-[#EEF0ED] p-0.5 text-[12px]">
          <span className="text-[#626D71] px-2 text-[11px]">Échelle :</span>
          {([90, 120, 180] as const).map((span) => (
            <button
              key={span}
              type="button"
              onClick={() => setZoomSpanMin(span)}
              className={`h-7 px-2.5 rounded-[8px] font-medium transition-all ${
                zoomSpanMin === span
                  ? 'bg-[#1C2126] text-white'
                  : 'text-[#626D71] hover:text-[#20252A]'
              }`}
            >
              {span === 90 ? '1h30' : span === 120 ? '2h' : '3h'}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Gantt Timeline + Right Block Inspector */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <div className="flex-1 flex flex-col min-w-0 overflow-auto">
          {/* Time Ruler */}
          <div className="sticky top-0 z-20 flex bg-[#F6F7F5] border-b border-[#DDE1DE] h-8 shrink-0">
            <div className="w-[210px] shrink-0 sticky left-0 z-30 bg-[#F6F7F5] border-r border-[#DDE1DE] px-3 flex items-center text-[11px] font-semibold text-[#626D71]">
              Bloc · Véhicule affecté
            </div>
            <div className="flex-1 relative min-w-[640px]">
              {timeMarkers.map((t) => {
                const left = toPct(t);
                if (left < 0 || left > 93) return null;
                return (
                  <div
                    key={t}
                    style={{ left: `${left}%` }}
                    className="absolute top-0 bottom-0 border-l border-[#DDE1DE] pl-1 flex items-center text-[10px] font-mono-tabular text-[#626D71]"
                  >
                    {formatSecondsToHM(t)}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sticky Block Rows */}
          <div className="divide-y divide-[#EEF0ED]">
            {plan.blocks.map((block) => {
              const isSel = block.id === selectedBlock?.id;
              const routeColor = getRouteColor(block.lineCode);
              const hasConflict = vehicleConflicts.some(
                (c) => c.refId === block.id || c.refId === block.assignedVehicleId
              );

              return (
                <div
                  key={block.id}
                  onClick={() => setSelectedBlockId(block.id)}
                  className={`flex h-12 cursor-pointer transition-colors ${
                    isSel ? 'bg-[#FFF6CD]/65' : 'hover:bg-[#F6F7F5]'
                  }`}
                >
                  <div className="w-[210px] shrink-0 sticky left-0 z-10 bg-white border-r border-[#DDE1DE] px-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <RouteTag lineCode={block.lineCode} size="sm" />
                      <div className="min-w-0">
                        <div className="font-mono-tabular text-[12px] font-semibold text-[#20252A] truncate">
                          {block.id}
                        </div>
                        <div className="text-[11px] text-[#626D71] font-mono-tabular">
                          {block.assignedVehicleId ?? 'Sans véhicule'}
                        </div>
                      </div>
                    </div>
                    {hasConflict && (
                      <AlertTriangle
                        className="w-4 h-4 text-[#B52D3D] shrink-0"
                        aria-label="Conflit détecté sur ce bloc"
                      />
                    )}
                  </div>

                  {/* Proportional Gantt Bars */}
                  <div className="flex-1 relative min-w-[640px]">
                    {timeMarkers.map((t) => {
                      const left = toPct(t);
                      if (left < 0 || left > 100) return null;
                      return (
                        <div
                          key={t}
                          style={{ left: `${left}%` }}
                          className="absolute inset-y-0 border-l border-[#EEF0ED]"
                        />
                      );
                    })}

                    {block.segments.map((seg) => {
                      const left = Math.max(0, toPct(seg.startSec));
                      const right = Math.min(100, toPct(seg.endSec));
                      const width = Math.max(1.5, right - left);
                      if (right <= 0 || left >= 100) return null;

                      if (seg.kind === 'trip') {
                        return (
                          <div
                            key={seg.id}
                            style={{
                              left: `${left}%`,
                              width: `${width}%`,
                              backgroundColor: routeColor,
                            }}
                            title={`${seg.label} (${formatSecondsToHM(seg.startSec)}–${formatSecondsToHM(seg.endSec)})`}
                            className="absolute top-1.5 bottom-1.5 rounded-[8px] px-2.5 flex items-center justify-between text-white text-[11px] font-medium overflow-hidden shadow-xs"
                          >
                            <span className="truncate">{seg.label}</span>
                            <span className="font-mono-tabular text-[10px] opacity-90 ml-1 shrink-0">
                              {formatSecondsToHM(seg.startSec)}
                            </span>
                          </div>
                        );
                      }

                      if (seg.kind === 'recovery') {
                        return (
                          <div
                            key={seg.id}
                            style={{ left: `${left}%`, width: `${width}%` }}
                            title={`Battement ${formatSecondsToHM(seg.startSec)}–${formatSecondsToHM(seg.endSec)}`}
                            className="absolute top-3 bottom-3 rounded-[6px] border border-dashed border-[#626D71] bg-[#EEF0ED] flex items-center justify-center text-[10px] text-[#626D71] overflow-hidden"
                          >
                            Bat.
                          </div>
                        );
                      }

                      return (
                        <div
                          key={seg.id}
                          style={{ left: `${left}%`, width: `${width}%` }}
                          title={`HLP ${seg.label}`}
                          className="absolute top-3.5 bottom-3.5 rounded-[6px] bg-[#D6DBD7] flex items-center justify-center text-[10px] text-[#20252A] overflow-hidden"
                        >
                          HLP
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Unassigned Trips Tray */}
          <div className="mt-auto border-t border-[#DDE1DE] bg-[#F6F7F5] px-4 py-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[12px] font-semibold text-[#20252A]">
                Courses non affectées ({plan.unassignedTripIds.length})
              </span>
              {selectedBlock && isDraft && plan.unassignedTripIds.length > 0 && (
                <span className="text-[11px] text-[#626D71]">
                  Cliquez une course pour l’affecter au bloc sélectionné ({selectedBlock.id})
                </span>
              )}
            </div>
            {plan.unassignedTripIds.length === 0 ? (
              <div className="text-[12px] text-[#14765A] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Toutes les courses du plan sont affectées à un bloc.</span>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {plan.unassignedTripIds.map((tripId) => {
                  const trip = plan.trips.find((t) => t.id === tripId);
                  if (!trip) return null;
                  return (
                    <button
                      key={tripId}
                      type="button"
                      disabled={!isDraft || !selectedBlock}
                      onClick={() =>
                        selectedBlock && onAssignTripToBlock(tripId, selectedBlock.id)
                      }
                      className={`px-2.5 py-1.5 rounded-[5px] border text-[11px] font-mono-tabular flex items-center gap-2 ${
                        isDraft
                          ? 'border-[#ECCBA6] bg-[#FDF3E7] hover:bg-[#FFF6CD] text-[#20252A]'
                          : 'border-[#DDE1DE] bg-white text-[#626D71] cursor-not-allowed'
                      }`}
                    >
                      <RouteTag lineCode={trip.lineCode} size="sm" />
                      <span>{trip.id}</span>
                      <span>
                        {formatSecondsToHM(trip.startSec)}–{formatSecondsToHM(trip.endSec)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Selected Block Inspector */}
        {selectedBlock && (
          <aside className="w-[300px] shrink-0 border-l border-[#DDE1DE] bg-white p-4 overflow-y-auto space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular text-[14px] font-semibold text-[#20252A]">
                  {selectedBlock.id}
                </span>
                <RouteTag lineCode={selectedBlock.lineCode} />
              </div>
              <div className="text-[12px] text-[#626D71] mt-1">
                {selectedBlock.segments.filter((s) => s.kind === 'trip').length} courses ·{' '}
                {selectedBlock.segments.length} segments
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#20252A]">
                Affectation véhicule (journée type)
              </label>
              <div className="flex items-center gap-2">
                <BusFront className="w-4 h-4 text-[#626D71] shrink-0" />
                <select
                  disabled={!isDraft}
                  aria-label={`Véhicule affecté au bloc ${selectedBlock.id}`}
                  value={selectedBlock.assignedVehicleId ?? ''}
                  onChange={(e) =>
                    onAssignVehicle(selectedBlock.id, e.target.value || null)
                  }
                  className="flex-1 h-8 rounded-[6px] border border-[#DDE1DE] bg-[#F6F7F5] px-2 text-[12px] text-[#20252A] disabled:opacity-60"
                >
                  <option value="">— Non assigné —</option>
                  {fleet
                    .filter((v) => v.adminStatus !== 'maintenance')
                    .map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.id} ({v.model.split(' ')[0]} · {v.capacity} pl.)
                      </option>
                    ))}
                </select>
              </div>
              {!isDraft && (
                <p className="text-[11px] text-[#626D71]">
                  Plan en lecture seule. Créez un brouillon pour tester une réaffectation.
                </p>
              )}
            </div>

            {/* Segment Breakdown */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[#626D71] uppercase tracking-wider">
                Séquence du bloc
              </div>
              <div className="divide-y divide-[#EEF0ED] border border-[#DDE1DE] rounded-[6px]">
                {selectedBlock.segments.map((seg) => (
                  <div key={seg.id} className="px-2.5 py-2 text-[12px] flex justify-between gap-2">
                    <span className="font-medium text-[#20252A] truncate">{seg.label}</span>
                    <span className="font-mono-tabular text-[#626D71] shrink-0">
                      {formatSecondsToHM(seg.startSec)}–{formatSecondsToHM(seg.endSec)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Local Validation Alerts */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[#626D71] uppercase tracking-wider">
                Contrôles locaux
              </div>
              {vehicleConflicts.length === 0 ? (
                <div className="rounded-[6px] border border-[#BBDED1] bg-[#E7F4EF] p-2.5 text-[11px] text-[#14765A] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Aucun chevauchement véhicule ni battement insuffisant.</span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {vehicleConflicts.map((err) => (
                    <div
                      key={err.id}
                      className={`rounded-[6px] border p-2.5 text-[11px] flex items-start gap-1.5 ${
                        err.severity === 'error'
                          ? 'border-[#ECC1C6] bg-[#FCECEF] text-[#B52D3D]'
                          : 'border-[#ECCBA6] bg-[#FDF3E7] text-[#A85A16]'
                      }`}
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{err.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
