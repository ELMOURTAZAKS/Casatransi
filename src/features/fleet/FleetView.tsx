import React, { useMemo, useState } from 'react';
import { BusFront, Search } from 'lucide-react';
import { transitMockAdapter } from '../../data/mockAdapter';
import { PageHeader } from '../../design-system/components/PageHeader';
import { RouteTag } from '../../design-system/components/RouteTag';
import { SourceTag, StatusBadge } from '../../design-system/components/StatusBadge';
import { classifyDeviationStatus } from '../../lib/headwayMetrics';
import { formatDeviationSec, formatFreshness } from '../../lib/timeFormat';
import { useTransitStore } from '../../store/useTransitStore';

export const FleetView: React.FC = () => {
  const { simClockSec, patterns, sessionActive } = useTransitStore();
  const fleet = useMemo(() => transitMockAdapter.getFleetAssets(), []);
  const observations = useMemo(
    () => (sessionActive ? transitMockAdapter.getObservationsAtClock(simClockSec, patterns) : []),
    [sessionActive, simClockSec, patterns]
  );

  const [tab, setTab] = useState<'physical' | 'theoretical'>('physical');
  const [query, setQuery] = useState('');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(fleet[0]?.id ?? '');

  const filteredFleet = useMemo(() => {
    const q = query.trim().toLowerCase();
    return fleet.filter(
      (v) =>
        !q ||
        v.id.toLowerCase().includes(q) ||
        v.model.toLowerCase().includes(q) ||
        v.plateNumber.toLowerCase().includes(q) ||
        (v.assignedBlockId ?? '').toLowerCase().includes(q)
    );
  }, [fleet, query]);

  const selectedAsset = fleet.find((v) => v.id === selectedVehicleId) ?? null;
  const selectedObs = observations.find((o) => o.vehicleId === selectedVehicleId) ?? null;

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <PageHeader
        title="Parc véhicules & Ressources"
        subtitle="Séparation stricte entre parc physique immatriculé et véhicules théoriques de planification / 72D."
        meta={
          <>
            <span className="font-mono-tabular font-semibold text-[#20252A]">
              {fleet.length} actifs physiques démo
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{observations.length} en ligne</span>
          </>
        }
        actions={
          tab === 'physical' ? (
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-[#626D71] absolute left-2.5 top-2.5" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher bus, plaque, bloc..."
                aria-label="Rechercher dans le parc véhicules"
                className="w-full h-9 pl-8 pr-2.5 rounded-[10px] border border-black/[0.1] bg-white text-[12px]"
              />
            </div>
          ) : undefined
        }
        tabs={
          <div className="inline-flex items-center gap-1 rounded-[11px] bg-black/[0.045] p-1">
            <button
              type="button"
              onClick={() => setTab('physical')}
              className={`h-7 px-3 rounded-[8px] text-[12px] font-medium transition-all ${
                tab === 'physical'
                  ? 'bg-white text-[#20252A] font-semibold shadow-2xs'
                  : 'text-[#626D71] hover:text-[#20252A]'
              }`}
            >
              Inventaire physique ({fleet.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('theoretical')}
              className={`h-7 px-3 rounded-[8px] text-[12px] font-medium transition-all ${
                tab === 'theoretical'
                  ? 'bg-white text-[#20252A] font-semibold shadow-2xs'
                  : 'text-[#626D71] hover:text-[#20252A]'
              }`}
            >
              Ressources théoriques (Plans & 72D)
            </button>
          </div>
        }
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {tab === 'physical' ? (
          <>
            <div className="flex-1 overflow-auto bg-white/75">
              <table className="w-full text-left border-collapse text-[12px]">
                <thead className="sticky top-0 bg-[#F6F7F5]/95 backdrop-blur-sm border-b border-black/[0.06] text-[#626D71] text-[11px]">
                  <tr>
                    <th className="py-2.5 px-5 font-medium">Véhicule</th>
                    <th className="py-2.5 px-3 font-medium">Modèle / Immat.</th>
                    <th className="py-2.5 px-3 text-right font-medium">Capacité</th>
                    <th className="py-2.5 px-3 font-medium">Disponibilité admin.</th>
                    <th className="py-2.5 px-3 font-medium">État opérationnel observé</th>
                    <th className="py-2.5 px-3 font-medium">Bloc / Course</th>
                    <th className="py-2.5 px-5 text-right font-medium">Fraîcheur obs.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  {filteredFleet.map((veh) => {
                    const obs = observations.find((o) => o.vehicleId === veh.id);
                    const isSel = veh.id === selectedVehicleId;
                    const devSt = obs ? classifyDeviationStatus(obs.scheduleDeviationSec) : 'unknown';

                    return (
                      <tr
                        key={veh.id}
                        onClick={() => setSelectedVehicleId(veh.id)}
                        className={`h-12 cursor-pointer transition-colors ${
                          isSel ? 'bg-[#FFF6CD]/75' : 'hover:bg-black/[0.02]'
                        }`}
                      >
                      <td className="px-5 font-mono-tabular font-semibold text-[#20252A] whitespace-nowrap">
                        {veh.id}
                      </td>
                      <td className="px-3">
                        <div className="font-medium text-[#20252A] whitespace-nowrap">{veh.model}</div>
                        <div className="text-[11px] font-mono-tabular text-[#626D71] whitespace-nowrap">
                          {veh.plateNumber} · {veh.depot}
                        </div>
                      </td>
                      <td className="px-3 text-right font-mono-tabular text-[#20252A] whitespace-nowrap">
                        {veh.capacity} pl.
                      </td>
                      <td className="px-3">
                        <StatusBadge
                          compact
                          status={
                            veh.adminStatus === 'available'
                              ? 'normal'
                              : veh.adminStatus === 'reserve'
                                ? 'info'
                                : 'warning'
                          }
                          label={
                            veh.adminStatus === 'available'
                              ? 'Disponible'
                              : veh.adminStatus === 'reserve'
                                ? 'Réserve'
                                : 'Maintenance'
                          }
                        />
                      </td>
                      <td className="px-3">
                        {obs ? (
                          <div className="flex items-center gap-2">
                            <RouteTag lineCode={obs.lineCode} size="sm" />
                            <StatusBadge
                              compact
                              status={devSt}
                              label={`En ligne (${formatDeviationSec(obs.scheduleDeviationSec)})`}
                            />
                          </div>
                        ) : (
                          <span className="text-[#64748B] whitespace-nowrap">Hors ligne / Non observé</span>
                        )}
                      </td>
                      <td className="px-3 font-mono-tabular whitespace-nowrap">
                        <div className="font-medium text-[#20252A]">{veh.assignedBlockId ?? '—'}</div>
                        {obs && <div className="text-[11px] text-[#626D71]">{obs.tripId}</div>}
                      </td>
                      <td className="px-5 text-right font-mono-tabular text-[#626D71] whitespace-nowrap">
                        {obs ? formatFreshness(simClockSec - obs.timestampSec) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {selectedAsset && (
            <aside className="w-[288px] shrink-0 border-l border-black/[0.06] bg-white/75 backdrop-blur-md overflow-y-auto">
                <div className="p-4 border-b border-black/[0.06] flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-[10px] bg-[#1C2126] text-[#F5C400] flex items-center justify-center">
                    <BusFront className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-mono-tabular text-[15px] font-semibold text-[#20252A]">
                      {selectedAsset.id}
                    </div>
                    <div className="text-[12px] text-[#626D71]">{selectedAsset.model}</div>
                  </div>
                </div>

                <div className="divide-y divide-black/[0.05] text-[12px]">
                  <div className="px-4 py-2.5 flex justify-between">
                    <span className="text-[#626D71]">Immatriculation</span>
                    <span className="font-mono-tabular font-medium">{selectedAsset.plateNumber}</span>
                  </div>
                  <div className="px-4 py-2.5 flex justify-between">
                    <span className="text-[#626D71]">Dépôt d’attache</span>
                    <span>{selectedAsset.depot}</span>
                  </div>
                  <div className="px-4 py-2.5 flex justify-between">
                    <span className="text-[#626D71]">Capacité nominale</span>
                    <span className="font-mono-tabular">{selectedAsset.capacity} passagers</span>
                  </div>
                  <div className="px-4 py-2.5 flex justify-between">
                    <span className="text-[#626D71]">Bloc planifié</span>
                    <span className="font-mono-tabular font-medium">
                      {selectedAsset.assignedBlockId ?? 'Aucun'}
                    </span>
                  </div>
                </div>

                <div className="p-4 border-t border-black/[0.06] space-y-2 text-[12px]">
                  <div className="text-[11px] font-semibold text-[#626D71] uppercase tracking-wider">
                    Dernière observation simulée
                  </div>
                  {selectedObs ? (
                    <div className="divide-y divide-black/[0.04]">
                      <div className="py-1.5 flex justify-between">
                        <span className="text-[#626D71]">Course</span>
                        <strong className="font-mono-tabular">{selectedObs.tripId}</strong>
                      </div>
                      <div className="py-1.5 flex justify-between">
                        <span className="text-[#626D71]">Vitesse</span>
                        <strong className="font-mono-tabular">{selectedObs.speedKmh} km/h</strong>
                      </div>
                      <div className="py-1.5 flex justify-between">
                        <span className="text-[#626D71]">Charge</span>
                        <strong className="font-mono-tabular">{selectedObs.occupancyPct} %</strong>
                      </div>
                      <div className="py-1.5 flex justify-between">
                        <span className="text-[#626D71]">Écart horaire</span>
                        <strong className="font-mono-tabular">
                          {formatDeviationSec(selectedObs.scheduleDeviationSec)}
                        </strong>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[#626D71]">Aucune télémétrie en cours pour ce véhicule.</p>
                  )}
                </div>
              </aside>
            )}
          </>
        ) : (
          <div className="flex-1 overflow-auto">
            <div className="max-w-[960px] mx-auto p-6">
              <div className="ct-glass rounded-[16px] overflow-hidden">
                <div className="px-5 py-4 border-b border-black/[0.06] flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-[15px] font-semibold text-[#20252A]">
                      Ressources hypothétiques de planification & archives
                    </h3>
                    <p className="text-[12px] text-[#626D71] mt-0.5">
                      Les véhicules théoriques utilisés dans les plans candidats ou les études SUMO ne
                      correspondent pas à des bus physiques immatriculés.
                    </p>
                  </div>
                  <SourceTag source="archive_72d" />
                </div>

                <div className="divide-y divide-black/[0.05] text-[12px]">
                  <div className="px-5 py-3.5 flex justify-between items-center">
                    <div>
                      <div className="font-semibold text-[#20252A]">
                        Flotte démo interactive (10 + 2 réserve/maint.)
                      </div>
                      <div className="text-[#626D71]">Périmètre Poste de contrôle L033/L082/L139</div>
                    </div>
                    <span className="font-mono-tabular font-semibold">12 actifs physiques démo</span>
                  </div>
                  <div className="px-5 py-3.5 flex justify-between items-center">
                    <div>
                      <div className="font-semibold text-[#20252A]">
                        Flotte de référence Archive SUMO 72D
                      </div>
                      <div className="text-[#626D71]">Modèle réseau complet (55 courses/run)</div>
                    </div>
                    <span className="font-mono-tabular font-semibold">52 véhicules théoriques</span>
                  </div>
                  <div className="px-5 py-3.5 flex justify-between items-center">
                    <div>
                      <div className="font-semibold text-[#20252A]">
                        Flotte étendue Archive SUMO 72D
                      </div>
                      <div className="text-[#626D71]">+2 véhicules sur L139_dir1_p7 (57 courses/run)</div>
                    </div>
                    <span className="font-mono-tabular font-semibold">54 véhicules théoriques</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
