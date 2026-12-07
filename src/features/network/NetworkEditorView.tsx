import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FileCode2,
  Info,
  Save,
  Search,
} from 'lucide-react';
import { transitMockAdapter } from '../../data/mockAdapter';
import { PageHeader } from '../../design-system/components/PageHeader';
import { RouteTag } from '../../design-system/components/RouteTag';
import { StatusBadge } from '../../design-system/components/StatusBadge';
import { validateGtfsFeed } from '../../lib/gtfsValidation';
import { useTransitStore } from '../../store/useTransitStore';
import { CasablancaMap } from '../control/CasablancaMap';
import { GtfsImportModal } from './GtfsImportModal';

export const NetworkEditorView: React.FC = () => {
  const {
    patterns,
    networkVersion,
    setNetworkVersion,
    movePatternStop,
    simClockSec,
  } = useTransitStore();

  const stops = useMemo(() => transitMockAdapter.getStops(), []);
  const lines = useMemo(() => transitMockAdapter.getLines(), []);

  const gtfsSummary = useMemo(() => validateGtfsFeed(patterns, stops), [patterns, stops]);

  const [selectedPatternId, setSelectedPatternId] = useState<string>('L139_dir1_p7');
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(true);
  const [showGtfsModal, setShowGtfsModal] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const isDraft = networkVersion === 'NET-2026.13-DRAFT';
  const selectedPattern = patterns.find((p) => p.id === selectedPatternId) ?? patterns[0];
  const selectedReport = gtfsSummary.patternReports.find(
    (r) => r.patternId === selectedPattern.id
  );

  const filteredPatterns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return patterns.filter((p) => {
      if (!showArchived && p.status === 'archived_unserved') return false;
      if (!q) return true;
      return (
        p.id.toLowerCase().includes(q) ||
        p.nameFr.toLowerCase().includes(q) ||
        p.lineCode.toLowerCase().includes(q)
      );
    });
  }, [patterns, showArchived, search]);

  const handleSaveDraft = () => {
    setSaveNotice(`Brouillon ${networkVersion} enregistré localement (08:18).`);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <PageHeader
        title="Réseau GTFS Casablanca"
        subtitle="Validation topologique MobilityData gtfs-validator : géométries shapes.txt, arrêts ordonnés et tracés archivés."
        meta={
          <>
            <StatusBadge
              compact
              status={isDraft ? 'warning' : 'normal'}
              label={isDraft ? 'Brouillon éditable' : 'Publié'}
            />
            <span className="font-mono-tabular">
              {gtfsSummary.activePatterns} actifs · {gtfsSummary.archivedPatterns} archivés ·{' '}
              {gtfsSummary.warningCount} anomalies · {gtfsSummary.totalCorridorKm} km
            </span>
          </>
        }
        actions={
          <>
            {saveNotice && (
              <span className="text-[12px] text-[#14765A] font-medium">{saveNotice}</span>
            )}
            <select
              aria-label="Version du réseau"
              value={networkVersion}
              onChange={(e) => {
                setNetworkVersion(e.target.value as 'NET-2026.12' | 'NET-2026.13-DRAFT');
                setSaveNotice(null);
              }}
              className="h-9 rounded-[10px] border border-black/[0.1] bg-white px-2.5 text-[12px] font-mono-tabular font-semibold text-[#20252A]"
            >
              <option value="NET-2026.12">NET-2026.12 (Publié)</option>
              <option value="NET-2026.13-DRAFT">NET-2026.13-DRAFT (Éditable)</option>
            </select>

            <button
              type="button"
              onClick={() => setShowGtfsModal(true)}
              className="h-9 px-3 rounded-[10px] border border-black/[0.1] bg-white hover:bg-[#EEF0ED] text-[#20252A] text-[12px] font-medium inline-flex items-center gap-1.5"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              <span>Aperçu import GTFS</span>
            </button>

            {isDraft && (
              <button
                type="button"
                onClick={handleSaveDraft}
                className="h-9 px-3.5 rounded-[10px] bg-[#F5C400] hover:bg-[#E2B500] text-[#20252A] text-[12px] font-semibold inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Enregistrer brouillon</span>
              </button>
            )}
          </>
        }
      />

      {/* Main 3-Pane Studio */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Tree */}
        <aside className="w-[276px] shrink-0 border-r border-black/[0.06] bg-white/75 backdrop-blur-md flex flex-col min-h-0">
          <div className="p-3 border-b border-black/[0.06] space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#626D71] absolute left-2.5 top-2.5" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ligne ou code parcours..."
                aria-label="Rechercher un parcours réseau"
                className="w-full h-8 pl-8 pr-2.5 rounded-[10px] border border-black/[0.1] bg-white text-[12px]"
              />
            </div>
            <label className="flex items-center gap-2 text-[11px] text-[#626D71] cursor-pointer">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="rounded border-black/20"
              />
              <span>Inclure tracés archivés non desservis</span>
            </label>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-black/[0.05]">
            {lines.map((line) => {
              const linePatterns = filteredPatterns.filter((p) => p.lineCode === line.code);
              if (linePatterns.length === 0) return null;
              return (
                <div key={line.code} className="py-2.5">
                  <div className="px-3 pb-1.5 flex items-center gap-2">
                    <RouteTag lineCode={line.code} size="sm" />
                    <span className="text-[12px] font-semibold text-[#20252A] truncate">
                      {line.corridorFr}
                    </span>
                  </div>
                  <div className="divide-y divide-black/[0.04]">
                    {linePatterns.map((pat) => {
                      const isSel = pat.id === selectedPattern.id;
                      const isArch = pat.status === 'archived_unserved';
                      return (
                        <button
                          key={pat.id}
                          type="button"
                          onClick={() => setSelectedPatternId(pat.id)}
                          className={`w-full text-left px-3.5 py-2 text-[12px] transition-colors ${
                            isSel ? 'bg-[#FFF6CD]/75' : 'hover:bg-black/[0.025]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-mono-tabular font-semibold text-[#20252A]">
                              {pat.id}
                            </span>
                            {isArch && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#626D71]">
                                <Archive className="w-3 h-3" />
                                Archivé
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#626D71] truncate mt-0.5">
                            {pat.directionLabelFr} · {pat.stops.length} arrêts
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Center Map */}
        <CasablancaMap
          patterns={patterns.map((p) =>
            p.id === selectedPattern.id ? { ...p, status: 'active' } : p
          )}
          stops={stops}
          observations={[]}
          incidents={[]}
          selectedLineFilter={selectedPattern.lineCode}
          selectedPatternId={selectedPattern.id}
          selectedVehicleId={null}
          followSelectedBus={false}
          simPlaying={false}
          simClockSec={simClockSec}
          readOnly
          onSelectVehicle={() => undefined}
        />

        {/* Right Ordered-Stop & GTFS Validation Inspector */}
        <aside className="w-[336px] shrink-0 border-l border-black/[0.06] bg-white/75 backdrop-blur-md flex flex-col min-h-0 overflow-y-auto">
          <div className="p-4 border-b border-black/[0.06] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tabular text-[14px] font-semibold text-[#20252A]">
                {selectedPattern.id}
              </span>
              <RouteTag lineCode={selectedPattern.lineCode} />
            </div>
            <div className="text-[12px] font-medium text-[#20252A]">{selectedPattern.nameFr}</div>

            {selectedReport && (
              <div className="pt-2 border-t border-black/[0.05] space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between text-[#14765A] font-medium">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Validation gtfs-validator</span>
                  </span>
                  <span className="font-mono-tabular">
                    {selectedReport.warnings.length === 0
                      ? 'Conforme'
                      : `${selectedReport.warnings.length} alerte(s)`}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 font-mono-tabular text-[#626D71]">
                  <div>
                    <div className="text-[10px]">Longueur</div>
                    <div className="font-semibold text-[#20252A]">
                      {selectedReport.routeLengthKm} km
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px]">Sommets shape</div>
                    <div className="font-semibold text-[#20252A]">
                      {selectedReport.shapeVertexCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px]">Inter-arrêt moy.</div>
                    <div className="font-semibold text-[#20252A]">
                      {selectedReport.avgStopSpacingM} m
                    </div>
                  </div>
                </div>
              </div>
            )}

            {selectedPattern.status === 'archived_unserved' ? (
              <div className="pt-2 border-t border-black/[0.05] text-[11px] text-[#20252A]">
                <div className="font-semibold flex items-center gap-1.5">
                  <Archive className="w-3.5 h-3.5 text-[#626D71]" />
                  <span>Parcours archivé · Non desservi</span>
                </div>
                <p className="mt-1 text-[#626D71]">{selectedPattern.archivedReason}</p>
              </div>
            ) : (
              <div className="text-[11px] text-[#626D71]">
                Intervalle nominal : {Math.round(selectedPattern.targetHeadwaySec / 60)} min ·
                Distance cumulée monotone : {selectedReport?.monotonicDistances ? 'Oui' : 'Non'}
              </div>
            )}
          </div>

          {/* Ordered Stop List */}
          <div className="flex-1 flex flex-col">
            <div className="px-4 py-2.5 border-b border-black/[0.06] flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#626D71] uppercase tracking-wider">
                Séquence ordonnée ({selectedPattern.stops.length} arrêts)
              </span>
              {!isDraft && <span className="text-[11px] text-[#626D71]">Lecture seule</span>}
            </div>

            <div className="divide-y divide-black/[0.05]">
              {selectedPattern.stops.map((ps, idx) => {
                const st = stops.find((s) => s.id === ps.stopId);
                return (
                  <div
                    key={`${ps.stopId}-${idx}`}
                    className="px-4 py-2.5 flex items-center justify-between gap-2 text-[12px]"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[#20252A] truncate">
                        <span className="font-mono-tabular text-[#626D71] mr-1.5">
                          {ps.sequence}.
                        </span>
                        {st?.nameFr ?? ps.stopId}
                      </div>
                      <div className="text-[11px] font-mono-tabular text-[#626D71]">
                        {(ps.distanceMeters / 1000).toFixed(2)} km · +
                        {Math.round(ps.scheduledOffsetSec / 60)}m
                      </div>
                    </div>

                    {isDraft && selectedPattern.status === 'active' && (
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => movePatternStop(selectedPattern.id, idx, -1)}
                          aria-label={`Monter arrêt ${st?.nameFr ?? ps.stopId}`}
                          className="p-1.5 rounded-[8px] hover:bg-black/[0.05] disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === selectedPattern.stops.length - 1}
                          onClick={() => movePatternStop(selectedPattern.id, idx, 1)}
                          aria-label={`Descendre arrêt ${st?.nameFr ?? ps.stopId}`}
                          className="p-1.5 rounded-[8px] hover:bg-black/[0.05] disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="p-4 border-t border-black/[0.06] bg-black/[0.015] text-[11px] text-[#626D71] space-y-1">
              <div className="font-semibold text-[#20252A] flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5" />
                <span>Périmètre géométrique</span>
              </div>
              <p>
                Les fonctions de calage voirie (snap-to-road), d’isochrones et de couverture
                démographique sont désactivées en l’absence de graphe OSM/SUMO et de recensement
                connectés.
              </p>
            </div>
          </div>
        </aside>
      </div>

      {showGtfsModal && (
        <GtfsImportModal patterns={patterns} onClose={() => setShowGtfsModal(false)} />
      )}
    </div>
  );
};
