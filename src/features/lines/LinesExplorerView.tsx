import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Clock,
  Info,
  LayoutGrid,
  List,
  Route,
  Search,
} from 'lucide-react';
import { PageHeader } from '../../design-system/components/PageHeader';
import { RouteTag } from '../../design-system/components/RouteTag';
import { SourceTag, StatusBadge } from '../../design-system/components/StatusBadge';
import { formatDurationMinSec } from '../../lib/timeFormat';
import { useTransitStore } from '../../store/useTransitStore';
import { useLinesCatalog } from './hooks/useLinesCatalog';
import { LineDetailWorkspace } from './LineDetailWorkspace';

export const LinesExplorerView: React.FC = () => {
  const { selectedLineCode, setSelectedLineCode } = useTransitStore();

  const [query, setQuery] = useState('');
  const [serviceId, setServiceId] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [sortBy, setSortBy] = useState<'code' | 'trips' | 'distance'>('code');

  const { meta, catalog, loading, error } = useLinesCatalog({
    search: query,
    serviceId,
    date: dateFilter,
  });

  const sortedLines = useMemo(() => {
    const list = [...(catalog?.lines ?? [])];
    if (sortBy === 'trips') {
      return list.sort((a, b) => b.validTripCount - a.validTripCount);
    }
    if (sortBy === 'distance') {
      return list.sort((a, b) => b.primaryDistanceMeters - a.primaryDistanceMeters);
    }
    return list.sort((a, b) => a.shortName.localeCompare(b.shortName, 'fr', { numeric: true }));
  }, [catalog, sortBy]);

  if (selectedLineCode) {
    return (
      <LineDetailWorkspace
        lineId={selectedLineCode}
        initialServiceId={serviceId}
        onBackToExplorer={() => setSelectedLineCode(null)}
      />
    );
  }

  const counts = meta?.validation?.counts;
  const provenance = meta?.provenance;

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <PageHeader
        title="Explorateur des lignes · Réseau CasaBus"
        subtitle="Catalogue complet importé du flux GTFS Casablanca : sens, variantes de parcours, distances, durées planifiées et fréquences."
        meta={
          <div className="flex flex-wrap items-center gap-2">
            <SourceTag source="scheduled_gtfs" />
            <span className="font-mono-tabular">
              {catalog?.totalCatalogCount ?? counts?.routes ?? '—'} lignes ·{' '}
              {counts?.stops ?? '—'} arrêts ·{' '}
              {counts?.tripsValidMonotonic?.toLocaleString('fr-FR') ?? '—'} courses validées
            </span>
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-64 sm:w-72">
              <Search className="w-3.5 h-3.5 text-[#626D71] absolute left-3 top-2.5" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ligne, terminus ou arrêt…"
                aria-label="Rechercher une ligne ou un arrêt"
                className="w-full h-9 pl-8.5 pr-3 rounded-[10px] border border-black/[0.1] bg-white text-[12px] text-[#20252A] placeholder:text-[#626D71] focus:outline-none focus:border-[#20252A]"
              />
            </div>

            <div
              className="inline-flex items-center rounded-[10px] bg-black/[0.045] p-1"
              role="group"
              aria-label="Mode d'affichage du catalogue"
            >
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`h-7 px-2.5 rounded-[7px] text-[12px] font-medium inline-flex items-center gap-1.5 ${
                  viewMode === 'table'
                    ? 'bg-white text-[#20252A] font-semibold shadow-2xs'
                    : 'text-[#626D71] hover:text-[#20252A]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Tableau</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`h-7 px-2.5 rounded-[7px] text-[12px] font-medium inline-flex items-center gap-1.5 ${
                  viewMode === 'cards'
                    ? 'bg-white text-[#20252A] font-semibold shadow-2xs'
                    : 'text-[#626D71] hover:text-[#20252A]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Cartes</span>
              </button>
            </div>
          </div>
        }
        tabs={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex items-center gap-1 rounded-[11px] bg-black/[0.045] p-1"
                role="group"
                aria-label="Filtrer par calendrier GTFS"
              >
                <button
                  type="button"
                  onClick={() => {
                    setServiceId('ALL');
                    setDateFilter('');
                  }}
                  className={`h-7 px-3 rounded-[8px] text-[12px] font-medium transition-all ${
                    serviceId === 'ALL' && !dateFilter
                      ? 'bg-white text-[#20252A] font-semibold shadow-2xs'
                      : 'text-[#626D71] hover:text-[#20252A]'
                  }`}
                >
                  Tous les services
                </button>
                {(meta?.calendars ?? []).map((cal) => (
                  <button
                    key={cal.serviceId}
                    type="button"
                    onClick={() => {
                      setServiceId(cal.serviceId);
                      setDateFilter('');
                    }}
                    className={`h-7 px-3 rounded-[8px] text-[12px] font-medium transition-all ${
                      serviceId === cal.serviceId
                        ? 'bg-white text-[#20252A] font-semibold shadow-2xs'
                        : 'text-[#626D71] hover:text-[#20252A]'
                    }`}
                  >
                    {cal.serviceId === 'SVC_WEEKDAY'
                      ? 'Semaine'
                      : cal.serviceId === 'SVC_SATURDAY'
                        ? 'Samedi'
                        : cal.serviceId === 'SVC_SUNDAY'
                          ? 'Dimanche'
                          : cal.labelFr}
                  </button>
                ))}
              </div>

              <label className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[10px] border border-black/[0.1] bg-white text-[11px] text-[#626D71]">
                <Calendar className="w-3.5 h-3.5 text-[#20252A]" />
                <span>Date :</span>
                <input
                  type="date"
                  value={dateFilter}
                  min={provenance?.validFrom ?? '2026-05-08'}
                  max={provenance?.validUntil ?? '2026-06-29'}
                  onChange={(e) => {
                    setDateFilter(e.target.value);
                    setServiceId('ALL');
                  }}
                  aria-label="Filtrer par date de service"
                  className="font-mono-tabular text-[#20252A] bg-transparent focus:outline-none"
                />
              </label>
            </div>

            <div className="flex items-center gap-2 text-[12px]">
              <span className="text-[#626D71]">Trier :</span>
              <select
                aria-label="Trier les lignes"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'code' | 'trips' | 'distance')}
                className="h-8 rounded-[9px] border border-black/[0.1] bg-white px-2.5 text-[12px] font-medium text-[#20252A]"
              >
                <option value="code">Numéro de ligne</option>
                <option value="trips">Courses quotidiennes</option>
                <option value="distance">Longueur du tracé</option>
              </select>
            </div>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[1440px] mx-auto p-6 space-y-5">
          {/* GTFS Provenance & Structural Validation Disclosure */}
          {provenance && counts && (
            <div className="rounded-[14px] border border-black/[0.08] bg-white/85 px-4 py-3 text-[12px] text-[#626D71] flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 max-w-4xl">
                <Info className="w-4 h-4 text-[#286395] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[#20252A]">
                    Source GTFS Casablanca ({provenance.mobilityDatabaseFeedId}) :{' '}
                  </span>
                  <span>
                    export {provenance.publisherName} ({provenance.repositoryLicense}) · validité{' '}
                    <span className="font-mono-tabular text-[#20252A]">
                      {provenance.validFrom} → {provenance.validUntil}
                    </span>
                    . Validation structurelle locale :{' '}
                    <span className="font-mono-tabular text-[#14765A] font-medium">
                      {counts.tripsValidMonotonic.toLocaleString('fr-FR')} courses monotones validées
                    </span>{' '}
                    et{' '}
                    <span className="font-mono-tabular text-[#A85A16] font-medium">
                      {(counts.tripsNonMonotonic + counts.tripsIncompleteStops).toLocaleString('fr-FR')} courses signalées/exclues
                    </span>{' '}
                    (validateur Java MobilityData non exécuté).
                  </span>
                </div>
              </div>
              <StatusBadge compact status="info" label="GTFS Réel · 62 lignes" />
            </div>
          )}

          {/* 4-Column Network Summary Strip */}
          <div className="ct-glass rounded-[16px] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-black/[0.06]">
            <div className="px-5 py-3.5">
              <div className="text-[11px] font-medium text-[#626D71]">Lignes CasaBus affichées</div>
              <div className="mt-1 font-mono-tabular text-[20px] font-semibold text-[#20252A]">
                {sortedLines.length} / {catalog?.totalCatalogCount ?? 62}
              </div>
              <div className="text-[11px] text-[#626D71] mt-0.5">Réseau bus complet Alsa</div>
            </div>
            <div className="px-5 py-3.5">
              <div className="text-[11px] font-medium text-[#626D71]">Arrêts physiques indexés</div>
              <div className="mt-1 font-mono-tabular text-[20px] font-semibold text-[#20252A]">
                {counts?.stops?.toLocaleString('fr-FR') ?? '—'}
              </div>
              <div className="text-[11px] text-[#626D71] mt-0.5">Coordonnées WGS84 Casablanca</div>
            </div>
            <div className="px-5 py-3.5">
              <div className="text-[11px] font-medium text-[#626D71]">Horaires & tracés validés</div>
              <div className="mt-1 font-mono-tabular text-[20px] font-semibold text-[#20252A]">
                {counts?.tripsValidMonotonic?.toLocaleString('fr-FR') ?? '—'}
              </div>
              <div className="text-[11px] text-[#626D71] mt-0.5">
                {counts?.shapes ?? 62} géométries de corridor
              </div>
            </div>
            <div className="px-5 py-3.5">
              <div className="text-[11px] font-medium text-[#626D71]">Télémétrie AVL & XGBoost</div>
              <div className="mt-1 font-mono-tabular text-[20px] font-semibold text-[#64748B]">
                Indisponible
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5">
                Aucune donnée GPS temps réel substituée
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-[14px] border border-[#ECC1C6] bg-[#FCECEF] p-4 text-[12px] text-[#B52D3D] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Erreur lors du chargement du catalogue GTFS : {error}</span>
            </div>
          )}

          {loading && !catalog ? (
            <div className="ct-glass rounded-[16px] p-4 space-y-2">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-10 rounded-[8px] bg-black/[0.04] animate-pulse" />
              ))}
            </div>
          ) : sortedLines.length === 0 ? (
            <div className="ct-glass rounded-[16px] p-10 text-center text-[13px] text-[#626D71]">
              Aucune ligne ou arrêt ne correspond à votre recherche « {query} ».
            </div>
          ) : viewMode === 'table' ? (
            <div className="ct-glass rounded-[16px] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[12px]">
                  <thead className="bg-black/[0.025] border-b border-black/[0.06] text-[#626D71] text-[11px]">
                    <tr>
                      <th className="py-2.5 pl-5 pr-3 font-medium">Ligne</th>
                      <th className="py-2.5 px-3 font-medium">Terminus & corridor</th>
                      <th className="py-2.5 px-3 text-right font-medium">Sens / Variantes</th>
                      <th className="py-2.5 px-3 text-right font-medium">Longueur</th>
                      <th className="py-2.5 px-3 text-right font-medium">Durée GTFS</th>
                      <th className="py-2.5 px-3 text-right font-medium">Courses valides</th>
                      <th className="py-2.5 pl-3 pr-5 text-right font-medium">Inspection</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.05]">
                    {sortedLines.map((line) => (
                      <tr
                        key={line.routeId}
                        onClick={() => setSelectedLineCode(line.routeId)}
                        className="h-11 hover:bg-[#FFF6CD]/45 cursor-pointer transition-colors"
                      >
                        <td className="pl-5 pr-3 whitespace-nowrap">
                          <RouteTag lineCode={line.shortName} colorHex={line.colorHex} size="sm" />
                        </td>
                        <td className="px-3">
                          <div className="font-medium text-[#20252A] truncate max-w-[380px]">
                            {line.longName}
                          </div>
                          {!line.activeOnSelectedService && (
                            <span className="text-[10px] text-[#A85A16]">
                              Inactif sur le calendrier sélectionné
                            </span>
                          )}
                        </td>
                        <td className="px-3 text-right font-mono-tabular text-[#20252A] whitespace-nowrap">
                          {line.directionCount} sens · {line.patternCount} var.
                        </td>
                        <td className="px-3 text-right font-mono-tabular text-[#20252A] whitespace-nowrap">
                          {(line.primaryDistanceMeters / 1000).toFixed(2)} km
                        </td>
                        <td className="px-3 text-right font-mono-tabular text-[#20252A] whitespace-nowrap">
                          {formatDurationMinSec(line.primaryDurationSec)}
                        </td>
                        <td className="px-3 text-right font-mono-tabular whitespace-nowrap">
                          <span className="font-semibold text-[#20252A]">
                            {line.validTripCount.toLocaleString('fr-FR')}
                          </span>
                          {line.flaggedTripCount > 0 && (
                            <span className="text-[10px] text-[#A85A16] ml-1">
                              ({line.flaggedTripCount} sig.)
                            </span>
                          )}
                        </td>
                        <td className="pl-3 pr-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedLineCode(line.routeId);
                            }}
                            className="h-7 px-3 rounded-[8px] bg-[#F5C400] hover:bg-[#E2B500] text-[#1C2126] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <span>Fiche ligne</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sortedLines.map((line) => (
                <div
                  key={line.routeId}
                  className="ct-glass rounded-[16px] overflow-hidden flex flex-col justify-between"
                >
                  <div className="p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <RouteTag lineCode={line.shortName} colorHex={line.colorHex} />
                        <span className="text-[11px] font-medium text-[#626D71]">
                          {line.modeLabel}
                        </span>
                      </div>
                      <span className="font-mono-tabular text-[11px] text-[#626D71]">
                        {line.validTripCount} courses
                      </span>
                    </div>

                    <h2 className="text-[14px] font-semibold text-[#20252A] leading-snug">
                      {line.longName}
                    </h2>

                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-black/[0.06] text-[12px]">
                      <div>
                        <div className="text-[11px] text-[#626D71]">Longueur & sens</div>
                        <div className="font-mono-tabular font-semibold text-[#20252A] mt-0.5 flex items-center gap-1">
                          <Route className="w-3.5 h-3.5 text-[#626D71]" />
                          <span>
                            {(line.primaryDistanceMeters / 1000).toFixed(1)} km · {line.directionCount} sens
                          </span>
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#626D71]">Durée médiane GTFS</div>
                        <div className="font-mono-tabular font-semibold text-[#20252A] mt-0.5 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#626D71]" />
                          <span>{formatDurationMinSec(line.primaryDurationSec)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1 pt-2 border-t border-black/[0.06] text-[11px]">
                      {line.directions.slice(0, 2).map((d) => (
                        <div key={d.patternId} className="flex items-center justify-between gap-2">
                          <span className="truncate text-[#20252A]">
                            Sens {d.directionId} → {d.headsign}
                          </span>
                          <span className="font-mono-tabular text-[#626D71] shrink-0">
                            {d.stopCount} arrêts
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="px-5 py-3 border-t border-black/[0.06] bg-black/[0.015] flex items-center justify-between">
                    <span className="font-mono-tabular text-[11px] text-[#626D71]">
                      /lines/{line.routeId}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedLineCode(line.routeId)}
                      className="h-8 px-3.5 rounded-[10px] bg-[#F5C400] hover:bg-[#E2B500] text-[#1C2126] text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>Fiche ligne</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
