import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Info,
  RadioTower,
  Search,
  Waypoints,
} from 'lucide-react';
import { PageHeader } from '../../design-system/components/PageHeader';
import { RouteTag } from '../../design-system/components/RouteTag';
import { SourceTag, StatusBadge } from '../../design-system/components/StatusBadge';
import { transitApi } from '../../lib/api/transitApi';
import { useApiQuery } from '../../lib/query/useApiQuery';
import { formatSecondsToHM, formatSecondsToHMS } from '../../lib/timeFormat';
import { useTransitStore } from '../../store/useTransitStore';
import { NetworkHourlyLoadEChart } from './components/NetworkHourlyLoadEChart';
import { NetworkTopLinesEChart } from './components/NetworkTopLinesEChart';

const DATE_PRESETS = [
  { label: 'Semaine · 24/06/2026', iso: '2026-06-24' },
  { label: 'Samedi · 27/06/2026', iso: '2026-06-27' },
  { label: 'Dimanche · 28/06/2026', iso: '2026-06-28' },
  { label: "Aujourd'hui · 07/12/2026", iso: '2026-12-07' },
];

const CLOCK_PRESETS = [
  { label: '07:30', sec: 7 * 3600 + 30 * 60 },
  { label: '08:30', sec: 8 * 3600 + 30 * 60 },
  { label: '12:30', sec: 12 * 3600 + 30 * 60 },
  { label: '17:30', sec: 17 * 3600 + 30 * 60 },
  { label: '20:30', sec: 20 * 3600 + 30 * 60 },
];

export const OverviewView: React.FC = () => {
  const {
    operatingDate,
    setOperatingDate,
    serviceCalendarFilter,
    setServiceCalendarFilter,
    operatingClockSec,
    setOperatingClockSec,
    openLineDetail,
    openIncidentDetail,
    setActiveSection,
    setSelectedLineFilter,
    setSelectedPatternId,
  } = useTransitStore();

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'active' | 'trips' | 'code'>('active');

  // Bucket clock by 60s for overview query caching
  const clockBucket = Math.floor(operatingClockSec / 60) * 60;
  const serviceParam = serviceCalendarFilter !== 'AUTO_DATE' ? serviceCalendarFilter : undefined;

  const overviewQuery = useApiQuery(
    `overview:${operatingDate}:${clockBucket}:${serviceParam ?? 'auto'}`,
    (signal) =>
      transitApi.getNetworkOverview(
        { date: operatingDate, clockSec: clockBucket, serviceId: serviceParam },
        signal
      ),
    { staleTimeMs: 25_000, keepPreviousData: true }
  );

  const data = overviewQuery.data;

  const filteredLines = useMemo(() => {
    const rows = data?.lines ?? [];
    const q = search.trim().toLowerCase();
    const matched = q
      ? rows.filter(
          (r) =>
            r.shortName.toLowerCase().includes(q) ||
            r.longName.toLowerCase().includes(q) ||
            r.routeId.toLowerCase().includes(q)
        )
      : [...rows];

    if (sortBy === 'active') {
      return matched.sort(
        (a, b) =>
          b.activeTripsAtClock - a.activeTripsAtClock ||
          b.scheduledTripsOnDate - a.scheduledTripsOnDate ||
          a.shortName.localeCompare(b.shortName, 'fr', { numeric: true })
      );
    }
    if (sortBy === 'trips') {
      return matched.sort(
        (a, b) =>
          b.scheduledTripsOnDate - a.scheduledTripsOnDate ||
          a.shortName.localeCompare(b.shortName, 'fr', { numeric: true })
      );
    }
    return matched.sort((a, b) => a.shortName.localeCompare(b.shortName, 'fr', { numeric: true }));
  }, [data, search, sortBy]);

  const openControlForLine = (routeId: string) => {
    setSelectedLineFilter(routeId);
    setSelectedPatternId(null);
    setActiveSection('control');
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
      <PageHeader
        title="Vue d’ensemble réseau · CasaBus Casablanca"
        subtitle="Offre planifiée sur l’ensemble des 62 lignes GTFS importées, charge horaire théorique et suivi des incidents enregistrés."
        meta={
          <>
            <SourceTag source="scheduled_gtfs" />
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              Service du {operatingDate} · {formatSecondsToHMS(operatingClockSec)}
            </span>
            {data && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {data.activeServiceIds.length > 0
                    ? `Calendrier(s) : ${data.activeServiceIds.join(', ')}`
                    : 'Aucun service actif à cette date'}
                </span>
              </>
            )}
          </>
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => setActiveSection('lines')}
              className="h-9 px-3.5 rounded-[10px] border border-black/[0.1] bg-white hover:bg-[#F2F4F1] text-[#20252A] text-[12px] font-medium inline-flex items-center gap-1.5"
            >
              <Waypoints className="w-3.5 h-3.5" />
              <span>Catalogue 62 lignes</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('control')}
              className="h-9 px-4 rounded-[10px] bg-[#1C2126] hover:bg-[#2B3238] text-white text-[12px] font-medium inline-flex items-center gap-1.5"
            >
              <RadioTower className="w-3.5 h-3.5 text-[#F5C400]" />
              <span>Poste de contrôle</span>
            </button>
          </>
        }
        tabs={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[10px] border border-black/[0.1] bg-white text-[12px] text-[#626D71]">
                <Calendar className="w-3.5 h-3.5 text-[#20252A]" />
                <span>Date :</span>
                <input
                  type="date"
                  value={operatingDate}
                  onChange={(e) => {
                    setOperatingDate(e.target.value);
                    setServiceCalendarFilter('AUTO_DATE');
                  }}
                  aria-label="Date d'exploitation"
                  className="font-mono-tabular text-[#20252A] bg-transparent focus:outline-none"
                />
              </label>

              <div className="flex flex-wrap items-center gap-1">
                {DATE_PRESETS.map((p) => (
                  <button
                    key={p.iso}
                    type="button"
                    onClick={() => {
                      setOperatingDate(p.iso);
                      setServiceCalendarFilter('AUTO_DATE');
                    }}
                    className={`h-7 px-2.5 rounded-[8px] text-[11px] font-medium transition-colors ${
                      operatingDate === p.iso
                        ? 'bg-[#1C2126] text-white'
                        : 'bg-black/[0.045] hover:bg-black/[0.08] text-[#626D71]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1">
              <span className="text-[11px] text-[#626D71] mr-1">Heure :</span>
              {CLOCK_PRESETS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => setOperatingClockSec(c.sec)}
                  className={`h-7 px-2 rounded-[8px] font-mono-tabular text-[11px] font-medium transition-colors ${
                    Math.abs(operatingClockSec - c.sec) < 300
                      ? 'bg-[#F5C400] text-[#1C2126] font-semibold'
                      : 'bg-black/[0.045] hover:bg-black/[0.08] text-[#626D71]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        }
      />

      <div className="w-full max-w-[1440px] mx-auto p-6 space-y-6">
        {overviewQuery.bootingMessage && (
          <div className="rounded-[14px] border border-[#BBD3E6] bg-[#EAF2F8] px-4 py-3 text-[12px] text-[#286395]">
            {overviewQuery.bootingMessage}
          </div>
        )}

        {overviewQuery.error && (
          <div className="rounded-[14px] border border-[#ECC1C6] bg-[#FCECEF] px-4 py-3 text-[12px] text-[#B52D3D] flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Erreur API : {overviewQuery.error}</span>
            </span>
            <button
              type="button"
              onClick={overviewQuery.refetch}
              className="underline font-semibold"
            >
              Réessayer
            </button>
          </div>
        )}

        {/* Honest GTFS Validity Banner */}
        {data && (
          <div
            className={`rounded-[14px] border px-4 py-3 text-[12px] flex flex-wrap items-center justify-between gap-3 ${
              !data.feedValidity.isWithinFeedValidity
                ? 'border-[#ECCBA6] bg-[#FDF3E7] text-[#A85A16]'
                : 'border-black/[0.08] bg-white/85 text-[#626D71]'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#286395]" />
              <div>
                <span className="font-semibold text-[#20252A]">
                  Période du jeu GTFS Casablanca :{' '}
                  <span className="font-mono-tabular">
                    {data.feedValidity.validFromDisplay} → {data.feedValidity.validUntilDisplay}
                  </span>
                  .{' '}
                </span>
                <span>{data.feedValidity.validityNote}</span>
              </div>
            </div>
            {!data.feedValidity.isWithinFeedValidity && (
              <button
                type="button"
                onClick={() => {
                  setOperatingDate('2026-06-24');
                  setServiceCalendarFilter('AUTO_DATE');
                }}
                className="h-7 px-3 rounded-[8px] bg-[#1C2126] text-white text-[11px] font-medium shrink-0"
              >
                Revenir au 24/06/2026
              </button>
            )}
          </div>
        )}

        {/* Single-Elevation 6-KPI Strip */}
        <div className="ct-glass rounded-[16px] grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 divide-y lg:divide-y-0 lg:divide-x divide-black/[0.06]">
          <div className="px-4 py-3.5">
            <div className="text-[11px] text-[#626D71]">Lignes réseau</div>
            <div className="mt-1 font-mono-tabular text-[20px] font-semibold text-[#20252A]">
              {data ? data.kpis.totalRoutesCount : '—'}
            </div>
            <div className="text-[11px] text-[#626D71] mt-0.5">
              {data ? `${data.kpis.linesWithServiceOnDateCount} en service ce jour` : 'Chargement…'}
            </div>
          </div>

          <div className="px-4 py-3.5">
            <div className="text-[11px] text-[#626D71]">Courses planifiées</div>
            <div className="mt-1 font-mono-tabular text-[20px] font-semibold text-[#20252A]">
              {data ? data.kpis.scheduledTripsCount.toLocaleString('fr-FR') : '—'}
            </div>
            <div className="text-[11px] text-[#626D71] mt-0.5">Sur {operatingDate}</div>
          </div>

          <div className="px-4 py-3.5">
            <div className="text-[11px] text-[#626D71]">Courses actives à {formatSecondsToHM(operatingClockSec)}</div>
            <div className="mt-1 font-mono-tabular text-[20px] font-semibold text-[#14765A]">
              {data ? data.kpis.activeTripsAtClockCount : '—'}
            </div>
            <div className="text-[11px] text-[#626D71] mt-0.5">
              {data ? `${data.kpis.activeLinesCount} lignes en circulation` : 'Théorique GTFS'}
            </div>
          </div>

          <div className="px-4 py-3.5">
            <div className="text-[11px] text-[#626D71]">Incidents actifs</div>
            <div className="mt-1 font-mono-tabular text-[20px] font-semibold text-[#B52D3D]">
              {data ? data.kpis.openIncidentsCount : '—'}
            </div>
            <div className="text-[11px] text-[#626D71] mt-0.5">
              {data ? `${data.kpis.criticalIncidentsCount} critique(s) · SQLite` : 'Journal persisté'}
            </div>
          </div>

          <div className="px-4 py-3.5">
            <div className="text-[11px] text-[#626D71]">Télémétrie GPS / AVL</div>
            <div className="mt-1 font-mono-tabular text-[17px] font-semibold text-[#64748B]">
              Indisponible
            </div>
            <div className="text-[11px] text-[#64748B] mt-0.5">Aucun flux bus temps réel</div>
          </div>

          <div className="px-4 py-3.5">
            <div className="text-[11px] text-[#626D71]">Ponctualité réelle</div>
            <div className="mt-1 font-mono-tabular text-[17px] font-semibold text-[#64748B]">
              Indisponible
            </div>
            <div className="text-[11px] text-[#64748B] mt-0.5">Requiert passages AVL</div>
          </div>
        </div>

        {/* Interactive ECharts Row */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7 ct-glass rounded-[16px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-[#20252A]">
                  Charge horaire planifiée du réseau ({operatingDate})
                </h3>
                <p className="text-[11px] text-[#626D71]">
                  Départs GTFS par heure et courses simultanées théoriques (horloge marquée à {formatSecondsToHM(operatingClockSec)}).
                </p>
              </div>
              <SourceTag source="scheduled_gtfs" customLabel="Apache ECharts · GTFS" />
            </div>
            <div className="p-3 bg-white/80">
              <NetworkHourlyLoadEChart
                points={data?.hourlyProfile ?? []}
                clockSec={operatingClockSec}
                loading={overviewQuery.loading}
              />
            </div>
          </div>

          <div className="xl:col-span-5 ct-glass rounded-[16px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-black/[0.06] flex items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-[#20252A]">
                  Top 12 lignes par offre quotidienne
                </h3>
                <p className="text-[11px] text-[#626D71]">
                  Cliquez une barre pour ouvrir la fiche détaillée de la ligne.
                </p>
              </div>
            </div>
            <div className="p-3 bg-white/80">
              <NetworkTopLinesEChart
                lines={data?.lines ?? []}
                loading={overviewQuery.loading}
                onSelectLine={(routeId) => openLineDetail(routeId)}
              />
            </div>
          </div>
        </div>

        {/* Lower Split: Full 62-Line Operational Table + Persisted Incidents */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-8 ct-glass rounded-[16px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-semibold text-[#20252A]">
                  État des lignes ({filteredLines.length} / {data?.kpis.totalRoutesCount ?? 62})
                </h3>
                <p className="text-[11px] text-[#626D71]">
                  Cliquez une ligne pour ouvrir sa fiche détaillée ou basculez vers le Poste de contrôle.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-52">
                  <Search className="w-3.5 h-3.5 text-[#626D71] absolute left-2.5 top-2.5" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filtrer ligne ou corridor…"
                    aria-label="Filtrer les lignes du tableau de bord"
                    className="w-full h-8 pl-8 pr-2.5 rounded-[9px] border border-black/[0.1] bg-white text-[12px]"
                  />
                </div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'active' | 'trips' | 'code')}
                  aria-label="Trier l'état des lignes"
                  className="h-8 rounded-[9px] border border-black/[0.1] bg-white px-2.5 text-[12px]"
                >
                  <option value="active">Actives maintenant</option>
                  <option value="trips">Courses / jour</option>
                  <option value="code">Numéro</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-[12px]">
                <thead className="sticky top-0 z-10 bg-[#F7F8F6] border-b border-black/[0.06] text-[#626D71] text-[11px]">
                  <tr>
                    <th className="py-2.5 pl-5 pr-2 font-medium">Ligne</th>
                    <th className="py-2.5 px-3 font-medium">Corridor</th>
                    <th className="py-2.5 px-3 text-right font-medium">Courses / jour</th>
                    <th className="py-2.5 px-3 text-right font-medium">Actives à {formatSecondsToHM(operatingClockSec)}</th>
                    <th className="py-2.5 px-3 text-right font-medium">Intervalle moy.</th>
                    <th className="py-2.5 px-3 font-medium">Statut</th>
                    <th className="py-2.5 pl-2 pr-5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  {filteredLines.map((row) => (
                    <tr
                      key={row.routeId}
                      onClick={() => openLineDetail(row.routeId)}
                      className="h-11 hover:bg-[#FFF6CD]/45 cursor-pointer transition-colors"
                    >
                      <td className="pl-5 pr-2 whitespace-nowrap">
                        <RouteTag lineCode={row.shortName} colorHex={row.colorHex} size="sm" />
                      </td>
                      <td className="px-3">
                        <div className="font-medium text-[#20252A] truncate max-w-[260px]">
                          {row.longName}
                        </div>
                        <div className="text-[10px] text-[#626D71] font-mono-tabular">
                          {row.primaryDistanceKm} km · {row.stopsCount} arrêts
                        </div>
                      </td>
                      <td className="px-3 text-right font-mono-tabular font-semibold text-[#20252A]">
                        {row.scheduledTripsOnDate}
                      </td>
                      <td className="px-3 text-right font-mono-tabular font-semibold text-[#14765A]">
                        {row.activeTripsAtClock}
                      </td>
                      <td className="px-3 text-right font-mono-tabular text-[#626D71]">
                        {row.avgConsecutiveHeadwayMin !== null
                          ? `${row.avgConsecutiveHeadwayMin} min`
                          : '—'}
                      </td>
                      <td className="px-3">
                        <StatusBadge
                          compact
                          status={
                            row.serviceStatus === 'active_now'
                              ? 'normal'
                              : row.serviceStatus === 'scheduled_today'
                                ? 'info'
                                : 'unknown'
                          }
                          label={
                            row.serviceStatus === 'active_now'
                              ? 'En service'
                              : row.serviceStatus === 'scheduled_today'
                                ? 'Hors horaire'
                                : 'Sans service'
                          }
                        />
                      </td>
                      <td className="pl-2 pr-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openControlForLine(row.routeId);
                          }}
                          title="Ouvrir au Poste de contrôle"
                          className="h-7 px-2.5 rounded-[8px] border border-black/[0.1] bg-white hover:bg-[#EEF0ED] text-[11px] font-medium text-[#20252A] inline-flex items-center gap-1"
                        >
                          <RadioTower className="w-3 h-3 text-[#286395]" />
                          <span>Carte</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredLines.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-[12px] text-[#626D71]">
                        Aucune ligne ne correspond au filtre saisi.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="xl:col-span-4 ct-glass rounded-[16px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-black/[0.06] flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-[#20252A]">
                Incidents enregistrés ({data?.incidentsSummary.activeTotal ?? 0} actifs)
              </h3>
              <button
                type="button"
                onClick={() => setActiveSection('incidents')}
                className="text-[12px] font-medium text-[#286395] hover:underline inline-flex items-center gap-1"
              >
                <span>Gérer</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {!data || data.recentIncidents.length === 0 ? (
              <div className="p-6 text-center space-y-2.5 text-[12px] text-[#626D71]">
                <p>Aucun incident actif enregistré dans la base locale.</p>
                <button
                  type="button"
                  onClick={() => setActiveSection('incidents')}
                  className="h-8 px-3.5 rounded-[9px] bg-[#F5C400] hover:bg-[#E2B500] text-[#1C2126] font-semibold"
                >
                  Déclarer un incident
                </button>
              </div>
            ) : (
              <div className="divide-y divide-black/[0.05]">
                {data.recentIncidents.map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => openIncidentDetail(inc.id)}
                    className="w-full text-left px-5 py-3 hover:bg-black/[0.025] space-y-1 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {inc.routeShortName && (
                          <RouteTag
                            lineCode={inc.routeShortName}
                            colorHex={inc.routeColorHex}
                            size="sm"
                          />
                        )}
                        <StatusBadge
                          compact
                          status={
                            inc.severity === 'critical'
                              ? 'critical'
                              : inc.severity === 'warning'
                                ? 'warning'
                                : 'info'
                          }
                          label={
                            inc.status === 'open'
                              ? 'Ouvert'
                              : inc.status === 'acknowledged'
                                ? 'Acquitté'
                                : inc.status === 'resolved'
                                  ? 'Résolu'
                                  : 'Clôturé'
                          }
                        />
                      </div>
                      <span className="font-mono-tabular text-[11px] text-[#626D71]">
                        {formatSecondsToHMS(inc.reportedAtSec)}
                      </span>
                    </div>
                    <div className="text-[12px] font-semibold text-[#20252A]">{inc.title}</div>
                    <div className="text-[11px] text-[#626D71] truncate">{inc.description}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
