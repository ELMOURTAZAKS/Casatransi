import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BusFront,
  CheckCircle2,
  Clock,
  Flag,
  Navigation,
  Plus,
  RadioTower,
  Waypoints,
} from 'lucide-react';
import { PageHeader } from '../../design-system/components/PageHeader';
import { RouteTag } from '../../design-system/components/RouteTag';
import { SourceTag, StatusBadge } from '../../design-system/components/StatusBadge';
import { getRouteColor } from '../../design-system/tokens';
import { transitApi } from '../../lib/api/transitApi';
import { invalidateQueryCache } from '../../lib/query/queryCache';
import { useApiQuery } from '../../lib/query/useApiQuery';
import {
  formatDurationMinSec,
  formatSecondsToHM,
  formatSecondsToHMS,
} from '../../lib/timeFormat';
import { useTransitStore } from '../../store/useTransitStore';
import type { IncidentCategoryDto, IncidentSeverityDto } from '../../types/api';
import { TripMiniMap } from './components/TripMiniMap';

interface TripVehicleDetailViewProps {
  kind: 'trip' | 'vehicle';
  id: string;
}

export const TripVehicleDetailView: React.FC<TripVehicleDetailViewProps> = ({ kind, id }) => {
  const {
    operatingDate,
    operatingClockSec,
    setOperatingClockSec,
    closeDetailView,
    openLineDetail,
    openIncidentDetail,
    setActiveSection,
    setSelectedLineFilter,
    setSelectedPatternId,
    setSelectedTripId,
  } = useTransitStore();

  const [reportOpen, setReportOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<IncidentSeverityDto>('warning');
  const [category, setCategory] = useState<IncidentCategoryDto>('corridor_delay');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isTripMode = kind === 'trip';
  const bucketClock = Math.floor(operatingClockSec / 5) * 5;

  const tripQuery = useApiQuery(
    isTripMode ? `trip-detail:${id}:${bucketClock}` : null,
    (signal) => transitApi.getTripDetail(id, operatingClockSec, signal),
    { enabled: isTripMode, staleTimeMs: 4000, keepPreviousData: true }
  );

  const vehicleQuery = useApiQuery(
    !isTripMode ? `telemetry-vehicle:${id}` : null,
    (signal) => transitApi.getTelemetryVehicleDetail(id, signal),
    { enabled: !isTripMode, staleTimeMs: 30_000 }
  );

  if (!isTripMode) {
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
        <PageHeader
          title={`Véhicule physique · ${id}`}
          subtitle="Interrogation de la télémétrie embarquée (AVL / GPS temps réel)."
          meta={<SourceTag source="unavailable" customLabel="Télémétrie temps réel indisponible" />}
          actions={
            <button
              type="button"
              onClick={closeDetailView}
              className="h-9 px-3.5 rounded-[10px] border border-black/[0.1] bg-white hover:bg-[#F2F4F1] text-[12px] font-medium inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Retour</span>
            </button>
          }
        />

        <div className="max-w-[920px] w-full mx-auto p-6">
          <div className="ct-glass rounded-[16px] p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[12px] bg-[#F1F4F6] flex items-center justify-center">
                <BusFront className="w-5 h-5 text-[#64748B]" />
              </div>
              <div>
                <h3 className="text-[16px] font-semibold text-[#20252A]">
                  Flux GPS / immatriculation véhicule indisponible
                </h3>
                <p className="text-[12px] text-[#626D71]">
                  {vehicleQuery.data?.message ??
                    'Aucun flux AVL temps réel n’est raccordé sur cette instance. Seules les courses planifiées du GTFS statique sont disponibles.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-black/[0.06] text-[12px]">
              {[
                ['Identifiant interrogé', id],
                ['Immatriculation', 'Indisponible'],
                ['Vitesse GPS', 'Indisponible'],
                ['Taux de charge', 'Indisponible'],
              ].map(([label, val]) => (
                <div key={label}>
                  <div className="text-[11px] text-[#626D71]">{label}</div>
                  <div className="font-mono-tabular font-semibold text-[#64748B] mt-0.5">{val}</div>
                </div>
              ))}
            </div>

            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveSection('control')}
                className="h-9 px-4 rounded-[10px] bg-[#1C2126] text-white text-[12px] font-medium inline-flex items-center gap-1.5"
              >
                <RadioTower className="w-3.5 h-3.5 text-[#F5C400]" />
                <span>Ouvrir le Poste de contrôle</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('lines')}
                className="h-9 px-4 rounded-[10px] border border-black/[0.1] bg-white hover:bg-[#F2F4F1] text-[12px] font-medium"
              >
                Parcourir les 62 lignes GTFS
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const trip = tripQuery.data;

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trip) return;
    if (title.trim().length < 3 || description.trim().length < 5) {
      setSubmitError('Saisissez un titre (min. 3 car.) et une description (min. 5 car.).');
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      await transitApi.createIncident({
        title: title.trim(),
        description: description.trim(),
        severity,
        category,
        routeId: trip.routeId,
        patternId: trip.patternId,
        tripId: trip.tripId,
        stopId: trip.nextStop?.stopId ?? trip.stopTimes[0]?.stopId ?? null,
        serviceDate: operatingDate,
        reportedAtSec: operatingClockSec,
      });
      invalidateQueryCache('incidents');
      invalidateQueryCache('overview');
      invalidateQueryCache(`trip-detail:${id}`);
      setTitle('');
      setDescription('');
      setReportOpen(false);
      tripQuery.refetch();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Erreur lors de la création.');
    } finally {
      setSubmitting(false);
    }
  };

  if (tripQuery.loading && !trip) {
    return (
      <div className="flex-1 p-6 max-w-[1360px] mx-auto w-full space-y-4">
        <div className="h-20 rounded-[16px] bg-white/75 border border-black/[0.06] animate-pulse" />
        <div className="h-64 rounded-[16px] bg-white/75 border border-black/[0.06] animate-pulse" />
      </div>
    );
  }

  if (tripQuery.error || !trip) {
    return (
      <div className="flex-1 p-6 max-w-[900px] mx-auto w-full">
        <div className="ct-glass rounded-[16px] p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#B52D3D] font-semibold">
            <AlertTriangle className="w-4 h-4" />
            <span>Course introuvable : {id}</span>
          </div>
          <p className="text-[12px] text-[#626D71]">
            {tripQuery.error ?? 'Cette course n’existe pas dans le jeu GTFS importé.'}
          </p>
          <button
            type="button"
            onClick={closeDetailView}
            className="h-9 px-3.5 rounded-[10px] bg-[#1C2126] text-white text-[12px] font-medium inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Retour</span>
          </button>
        </div>
      </div>
    );
  }

  const routeColor = getRouteColor(trip.routeId, trip.colorHex);
  const progressPct = Math.round(trip.progressRatio * 100);
  const statusLabel =
    trip.statusAtClock === 'in_service_theoretical'
      ? 'En course (horaire théorique)'
      : trip.statusAtClock === 'scheduled_not_started'
        ? `Départ prévu à ${formatSecondsToHM(trip.startSec)}`
        : `Terminée à ${formatSecondsToHM(trip.endSec)}`;
  const statusKind =
    trip.statusAtClock === 'in_service_theoretical'
      ? 'info'
      : trip.statusAtClock === 'completed_theoretical'
        ? 'archived'
        : 'unknown';

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
      <PageHeader
        title={`Course ${trip.tripId}`}
        subtitle={`${trip.shortName} · ${trip.headsign} (${trip.longName})`}
        meta={
          <>
            <RouteTag lineCode={trip.shortName} colorHex={trip.colorHex} size="sm" />
            <StatusBadge compact status={statusKind} label={statusLabel} />
            <span className="font-mono-tabular">
              Calendrier {trip.serviceId} · {formatSecondsToHM(trip.startSec)} →{' '}
              {formatSecondsToHM(trip.endSec)}
            </span>
          </>
        }
        actions={
          <>
            <button
              type="button"
              onClick={closeDetailView}
              className="h-9 px-3 rounded-[10px] border border-black/[0.1] bg-white hover:bg-[#F2F4F1] text-[12px] font-medium inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Retour</span>
            </button>
            <button
              type="button"
              onClick={() => openLineDetail(trip.routeId, trip.patternId)}
              className="h-9 px-3 rounded-[10px] border border-black/[0.1] bg-white hover:bg-[#F2F4F1] text-[12px] font-medium inline-flex items-center gap-1.5"
            >
              <Waypoints className="w-3.5 h-3.5" />
              <span>Fiche ligne {trip.shortName}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedLineFilter(trip.routeId);
                if (trip.patternId) setSelectedPatternId(trip.patternId);
                setSelectedTripId(trip.tripId);
                setActiveSection('control');
              }}
              className="h-9 px-3 rounded-[10px] bg-[#1C2126] hover:bg-[#2B3238] text-white text-[12px] font-medium inline-flex items-center gap-1.5"
            >
              <RadioTower className="w-3.5 h-3.5 text-[#F5C400]" />
              <span>Poste de contrôle</span>
            </button>
            <button
              type="button"
              onClick={() => setReportOpen((v) => !v)}
              className="h-9 px-3.5 rounded-[10px] bg-[#F5C400] hover:bg-[#E2B500] text-[#1C2126] text-[12px] font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Signaler un incident</span>
            </button>
          </>
        }
      />

      <div className="max-w-[1360px] w-full mx-auto p-6 space-y-5">
        {reportOpen && (
          <form
            onSubmit={handleReportSubmit}
            className="ct-glass rounded-[16px] p-5 space-y-3 border border-[#F5C400]"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-[#20252A]">
                Signaler un incident sur la course {trip.tripId} (ligne {trip.shortName})
              </h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="text-[12px] text-[#626D71] hover:text-[#20252A]"
              >
                Fermer
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Objet (ex. Ralentissement corridor Ain Diab)"
                className="md:col-span-2 h-9 px-3 rounded-[10px] border border-black/[0.1] bg-white text-[12px]"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as IncidentSeverityDto)}
                  aria-label="Sévérité"
                  className="h-9 px-2.5 rounded-[10px] border border-black/[0.1] bg-white text-[12px]"
                >
                  <option value="warning">Avertissement</option>
                  <option value="critical">Critique</option>
                  <option value="info">Information</option>
                </select>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as IncidentCategoryDto)}
                  aria-label="Catégorie"
                  className="h-9 px-2.5 rounded-[10px] border border-black/[0.1] bg-white text-[12px]"
                >
                  <option value="corridor_delay">Retard corridor</option>
                  <option value="service_disruption">Perturbation</option>
                  <option value="vehicle_issue">Matériel</option>
                  <option value="stop_accessibility">Arrêt</option>
                </select>
              </div>
            </div>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Constat opérationnel horodaté…"
              className="w-full p-3 rounded-[10px] border border-black/[0.1] bg-white text-[12px]"
            />
            {submitError && <div className="text-[12px] text-[#B52D3D]">{submitError}</div>}
            <div className="flex justify-end gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="h-9 px-4 rounded-[10px] bg-[#1C2126] text-white text-[12px] font-medium disabled:opacity-50"
              >
                {submitting ? 'Enregistrement…' : 'Enregistrer l’incident'}
              </button>
            </div>
          </form>
        )}

        {/* Single-Elevation KPI & Telemetry Honesty Strip */}
        <div className="ct-glass rounded-[16px] grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-black/[0.06]">
          <div className="px-5 py-3.5">
            <div className="text-[11px] text-[#626D71]">Avancement théorique à {formatSecondsToHMS(operatingClockSec)}</div>
            <div className="mt-1 font-mono-tabular text-[20px] font-semibold text-[#20252A]">
              {progressPct} %
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-[#EAECE8] overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${progressPct}%`, backgroundColor: routeColor }} />
            </div>
          </div>

          <div className="px-5 py-3.5">
            <div className="text-[11px] text-[#626D71]">Prochain arrêt prévu</div>
            <div className="mt-1 text-[13px] font-semibold text-[#20252A] truncate">
              {trip.nextStop?.stopName ?? '—'}
            </div>
            <div className="text-[11px] font-mono-tabular text-[#626D71] mt-0.5">
              {trip.etaToNextStopSec !== null
                ? `Dans ${formatDurationMinSec(trip.etaToNextStopSec)} (${formatSecondsToHM(trip.nextStop?.arrivalSec ?? 0)})`
                : 'Hors fenêtre active'}
            </div>
          </div>

          <div className="px-5 py-3.5">
            <div className="text-[11px] text-[#626D71]">Temps roulage vs arrêts</div>
            <div className="mt-1 font-mono-tabular text-[18px] font-semibold text-[#20252A]">
              {formatDurationMinSec(trip.runningDurationSec)}
            </div>
            <div className="text-[11px] font-mono-tabular text-[#626D71] mt-0.5">
              Total {formatDurationMinSec(trip.durationSec)} · Arrêts {formatDurationMinSec(trip.dwellTotalSec)}
            </div>
          </div>

          <div className="px-5 py-3.5">
            <div className="text-[11px] text-[#626D71]">Distance tracé GTFS</div>
            <div className="mt-1 font-mono-tabular text-[18px] font-semibold text-[#20252A]">
              {(trip.totalDistanceMeters / 1000).toFixed(2)} km
            </div>
            <div className="text-[11px] font-mono-tabular text-[#626D71] mt-0.5">
              {trip.stopTimes.length} arrêts ordonnés
            </div>
          </div>

          <div className="px-5 py-3.5">
            <div className="text-[11px] text-[#626D71]">Véhicule réel · GPS · Charge</div>
            <div className="mt-1 font-mono-tabular text-[16px] font-semibold text-[#64748B]">
              Indisponible
            </div>
            <div className="text-[11px] text-[#64748B] mt-0.5">
              Aucune télémétrie AVL raccordée
            </div>
          </div>
        </div>

        {/* Interactive Clock Inspection Slider */}
        <div className="ct-glass rounded-[14px] px-5 py-3 flex flex-wrap items-center justify-between gap-4 text-[12px]">
          <div className="flex items-center gap-2 text-[#20252A] font-medium">
            <Clock className="w-4 h-4 text-[#286395]" />
            <span>Horloge d’inspection de la course :</span>
            <span className="font-mono-tabular font-semibold">{formatSecondsToHMS(operatingClockSec)}</span>
          </div>
          <div className="flex-1 min-w-[220px] max-w-md flex items-center gap-3">
            <span className="font-mono-tabular text-[11px] text-[#626D71]">
              {formatSecondsToHM(trip.startSec)}
            </span>
            <input
              type="range"
              aria-label="Positionner l'horloge sur la course"
              min={Math.max(0, trip.startSec - 600)}
              max={trip.endSec + 600}
              step={30}
              value={Math.min(trip.endSec + 600, Math.max(Math.max(0, trip.startSec - 600), operatingClockSec))}
              onChange={(e) => setOperatingClockSec(Number(e.target.value))}
              className="flex-1 accent-[#1C2126]"
            />
            <span className="font-mono-tabular text-[11px] text-[#626D71]">
              {formatSecondsToHM(trip.endSec)}
            </span>
          </div>
        </div>

        {/* Map & Linked Incidents Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 ct-glass rounded-[16px] overflow-hidden">
            <div className="px-4 py-3 border-b border-black/[0.06] flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[#20252A] flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-[#286395]" />
                Position théorique sur le tracé GTFS
              </span>
              <span className="text-[11px] text-[#626D71] font-mono-tabular">
                {trip.position ? `${trip.position.lat.toFixed(4)}, ${trip.position.lng.toFixed(4)} · ${trip.position.bearing}°` : 'Hors circulation à cette heure'}
              </span>
            </div>
            <TripMiniMap
              routeId={trip.routeId}
              shortName={trip.shortName}
              colorHex={trip.colorHex}
              geometry={trip.geometry}
              stops={trip.stopTimes}
              position={trip.position}
            />
          </div>

          <div className="lg:col-span-5 ct-glass rounded-[16px] overflow-hidden">
            <div className="px-4 py-3 border-b border-black/[0.06] flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-[#20252A]">
                Incidents liés à cette course / ligne ({trip.linkedIncidents.length})
              </h3>
            </div>
            {trip.linkedIncidents.length === 0 ? (
              <div className="p-5 text-[12px] text-[#626D71]">
                Aucun incident enregistré sur cette course ou cette ligne.
              </div>
            ) : (
              <div className="divide-y divide-black/[0.05] max-h-[260px] overflow-y-auto">
                {trip.linkedIncidents.map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => openIncidentDetail(inc.id)}
                    className="w-full text-left px-4 py-3 hover:bg-black/[0.025] space-y-1 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge
                        compact
                        status={inc.severity === 'critical' ? 'critical' : inc.severity === 'warning' ? 'warning' : 'info'}
                        label={inc.status}
                      />
                      <span className="font-mono-tabular text-[11px] text-[#626D71]">
                        {formatSecondsToHMS(inc.reportedAtSec)}
                      </span>
                    </div>
                    <div className="text-[12px] font-semibold text-[#20252A]">{inc.title}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Full Stop-Times Schedule Table */}
        <div className="ct-glass rounded-[16px] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-black/[0.06] flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-[#20252A]">
              Détail des passages planifiés ({trip.stopTimes.length} arrêts)
            </h3>
            <span className="text-[11px] text-[#626D71] font-mono-tabular">
              Horaire GTFS statique · Pas de validation GPS
            </span>
          </div>
          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-[12px]">
              <thead className="sticky top-0 bg-[#F7F8F6] border-b border-black/[0.06] text-[#626D71] text-[11px]">
                <tr>
                  <th className="py-2.5 pl-5 pr-2 font-medium w-10">#</th>
                  <th className="py-2.5 px-3 font-medium">Arrêt</th>
                  <th className="py-2.5 px-3 text-right font-medium">Arrivée prévue</th>
                  <th className="py-2.5 px-3 text-right font-medium">Départ prévu</th>
                  <th className="py-2.5 px-3 text-right font-medium">Temps d’arrêt</th>
                  <th className="py-2.5 px-3 text-right font-medium">Roulage seg.</th>
                  <th className="py-2.5 pl-3 pr-5 text-right font-medium">État à {formatSecondsToHM(operatingClockSec)}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05]">
                {trip.stopTimes.map((st, idx) => {
                  const isTerminal = idx === trip.stopTimes.length - 1;
                  return (
                    <tr
                      key={`${st.sequence}-${st.stopId}`}
                      className={st.isNext ? 'bg-[#FFF6CD]/75' : ''}
                    >
                      <td className="py-2 pl-5 pr-2 font-mono-tabular text-[#626D71]">
                        {st.sequence}
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-medium text-[#20252A] flex items-center gap-1.5">
                          <span>{st.stopName}</span>
                          {isTerminal && <Flag className="w-3 h-3 text-[#286395]" />}
                        </div>
                        <div className="text-[10px] font-mono-tabular text-[#626D71]">
                          {st.stopCode ?? st.stopId}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-right font-mono-tabular text-[#20252A]">
                        {formatSecondsToHMS(st.arrivalSec)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-tabular text-[#626D71]">
                        {formatSecondsToHMS(st.departureSec)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-tabular text-[#626D71]">
                        {st.dwellSec > 0 ? `${st.dwellSec} s` : '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-tabular text-[#20252A]">
                        {idx === 0 ? 'Origine' : formatDurationMinSec(st.runningFromPrevSec)}
                      </td>
                      <td className="py-2 pl-3 pr-5 text-right font-mono-tabular">
                        {st.isPassed ? (
                          <span className="inline-flex items-center gap-1 text-[#14765A] font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Passé (théorique)
                          </span>
                        ) : st.isNext ? (
                          <span className="font-semibold text-[#A85A16]">Prochain arrêt</span>
                        ) : (
                          <span className="text-[#626D71]">À venir</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
