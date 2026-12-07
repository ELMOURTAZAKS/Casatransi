import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  MessageSquarePlus,
  Plus,
  TriangleAlert,
} from 'lucide-react';
import { PageHeader } from '../../design-system/components/PageHeader';
import { RouteTag } from '../../design-system/components/RouteTag';
import { SourceTag, StatusBadge } from '../../design-system/components/StatusBadge';
import { transitApi } from '../../lib/api/transitApi';
import { invalidateQueryCache } from '../../lib/query/queryCache';
import { useApiQuery } from '../../lib/query/useApiQuery';
import { formatSecondsToHMS } from '../../lib/timeFormat';
import { useTransitStore } from '../../store/useTransitStore';
import type {
  IncidentCategoryDto,
  IncidentDto,
  IncidentSeverityDto,
  IncidentStatusDto,
} from '../../types/api';

export const IncidentsView: React.FC = () => {
  const {
    operatingDate,
    operatingClockSec,
    selectedIncidentId,
    setSelectedIncidentId,
    openTripDetail,
    openLineDetail,
  } = useTransitStore();

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<IncidentSeverityDto>('warning');
  const [category, setCategory] = useState<IncidentCategoryDto>('service_disruption');
  const [routeId, setRouteId] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const queryKey = `incidents:list:${statusFilter}:${severityFilter}:${categoryFilter}`;
  const incidentsQuery = useApiQuery(
    queryKey,
    (signal) =>
      transitApi.getIncidents(
        {
          status: statusFilter !== 'all' ? statusFilter : undefined,
          severity: severityFilter !== 'all' ? severityFilter : undefined,
          category: categoryFilter !== 'all' ? categoryFilter : undefined,
        },
        signal
      ),
    { staleTimeMs: 10_000, keepPreviousData: true }
  );

  const linesQuery = useApiQuery('lines:catalog:all', (signal) =>
    transitApi.getLinesCatalog({}, signal)
  );

  const listData = incidentsQuery.data;
  const incidents = listData?.incidents ?? [];
  const summary = listData?.summary;

  const selected: IncidentDto | null = useMemo(() => {
    if (selectedIncidentId) {
      const found = incidents.find((i) => i.id === selectedIncidentId);
      if (found) return found;
    }
    return incidents[0] ?? null;
  }, [incidents, selectedIncidentId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3 || description.trim().length < 5) {
      setActionError('Saisissez un titre (min. 3 car.) et une description (min. 5 car.).');
      return;
    }
    setActionError(null);
    try {
      const created = await transitApi.createIncident({
        title: title.trim(),
        description: description.trim(),
        severity,
        category,
        routeId: routeId.trim() || null,
        serviceDate: operatingDate,
        reportedAtSec: operatingClockSec,
        actor: 'Poste local',
      });
      invalidateQueryCache('incidents');
      invalidateQueryCache('overview');
      setSelectedIncidentId(created.id);
      setTitle('');
      setDescription('');
      setRouteId('');
      setCreateOpen(false);
      incidentsQuery.refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur lors de la création.');
    }
  };

  const handleStatusChange = async (newStatus: IncidentStatusDto) => {
    if (!selected) return;
    setActionError(null);
    try {
      await transitApi.updateIncidentStatus(selected.id, {
        status: newStatus,
        actor: 'Poste local',
        summary: `Changement de statut vers ${newStatus}`,
      });
      invalidateQueryCache('incidents');
      invalidateQueryCache('overview');
      incidentsQuery.refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur lors de la mise à jour.');
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !noteInput.trim()) return;
    setActionError(null);
    try {
      await transitApi.addIncidentNote(selected.id, {
        author: 'Poste local',
        body: noteInput.trim(),
      });
      invalidateQueryCache('incidents');
      setNoteInput('');
      incidentsQuery.refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Erreur lors de l'ajout de note.");
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <PageHeader
        title="Gestion des incidents & Perturbations"
        subtitle="Registre persistant SQLite des anomalies d'exploitation, notes d'intervention et historique de résolution."
        meta={
          <>
            <span className="font-mono-tabular font-semibold text-[#20252A]">
              {summary ? `${summary.activeTotal} actif(s) sur ${summary.total}` : 'Chargement…'}
            </span>
            <span aria-hidden="true">·</span>
            <span>Base SQLite persistante</span>
          </>
        }
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen((v) => !v)}
            className="h-9 px-4 rounded-[10px] bg-[#F5C400] hover:bg-[#E2B500] text-[#1C2126] text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Déclarer un incident</span>
          </button>
        }
        tabs={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="inline-flex items-center gap-1 rounded-[11px] bg-black/[0.045] p-1"
              role="group"
              aria-label="Filtrer par statut"
            >
              {(
                [
                  ['all', 'Tous'],
                  ['open', 'Ouverts'],
                  ['acknowledged', 'Acquittés'],
                  ['resolved', 'Résolus'],
                  ['closed', 'Clôturés'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setStatusFilter(val)}
                  className={`h-7 px-3 rounded-[8px] text-[12px] font-medium transition-all ${
                    statusFilter === val
                      ? 'bg-white text-[#20252A] font-semibold shadow-2xs'
                      : 'text-[#626D71] hover:text-[#20252A]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                aria-label="Filtrer par sévérité"
                className="h-8 rounded-[9px] border border-black/[0.1] bg-white px-2.5 text-[12px]"
              >
                <option value="all">Toutes sévérités</option>
                <option value="critical">Critique</option>
                <option value="warning">Avertissement</option>
                <option value="info">Information</option>
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filtrer par catégorie"
                className="h-8 rounded-[9px] border border-black/[0.1] bg-white px-2.5 text-[12px]"
              >
                <option value="all">Toutes catégories</option>
                <option value="service_disruption">Perturbation service</option>
                <option value="corridor_delay">Retard corridor</option>
                <option value="stop_accessibility">Arrêt</option>
                <option value="vehicle_issue">Matériel</option>
              </select>
            </div>
          </div>
        }
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Create Incident Modal / Drawer */}
        {createOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <form
              onSubmit={handleCreate}
              className="max-w-lg w-full ct-glass rounded-[20px] p-6 space-y-4 shadow-2xl border border-[#F5C400]"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-semibold text-[#20252A] flex items-center gap-2">
                  <TriangleAlert className="w-5 h-5 text-[#B52D3D]" />
                  <span>Déclarer un nouvel incident</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="text-[12px] text-[#626D71] hover:text-[#20252A]"
                >
                  Annuler
                </button>
              </div>

              <div className="space-y-3 text-[12px]">
                <div>
                  <label className="block text-[11px] font-semibold text-[#626D71] mb-1">
                    Objet / Titre de l’incident
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ex. Congestion sévère Boulevard Mohammed V"
                    className="w-full h-9 px-3 rounded-[10px] border border-black/[0.1] bg-white text-[12px]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#626D71] mb-1">
                      Sévérité
                    </label>
                    <select
                      value={severity}
                      onChange={(e) => setSeverity(e.target.value as IncidentSeverityDto)}
                      className="w-full h-9 px-3 rounded-[10px] border border-black/[0.1] bg-white text-[12px]"
                    >
                      <option value="critical">Critique</option>
                      <option value="warning">Avertissement</option>
                      <option value="info">Information</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#626D71] mb-1">
                      Catégorie
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as IncidentCategoryDto)}
                      className="w-full h-9 px-3 rounded-[10px] border border-black/[0.1] bg-white text-[12px]"
                    >
                      <option value="service_disruption">Perturbation de service</option>
                      <option value="corridor_delay">Retard de corridor</option>
                      <option value="stop_accessibility">Accessibilité arrêt</option>
                      <option value="vehicle_issue">Problème véhicule</option>
                      <option value="schedule_mismatch">Écart horaire</option>
                      <option value="other">Autre</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#626D71] mb-1">
                    Ligne concernée (optionnel)
                  </label>
                  <select
                    value={routeId}
                    onChange={(e) => setRouteId(e.target.value)}
                    className="w-full h-9 px-3 rounded-[10px] border border-black/[0.1] bg-white text-[12px]"
                  >
                    <option value="">— Aucune ligne spécifique (incident réseau) —</option>
                    {(linesQuery.data?.lines ?? []).map((l) => (
                      <option key={l.routeId} value={l.routeId}>
                        Ligne {l.shortName} · {l.longName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#626D71] mb-1">
                    Description détaillée & constat
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    placeholder="Détails de l'événement, impacts constatés…"
                    className="w-full p-3 rounded-[10px] border border-black/[0.1] bg-white text-[12px]"
                  />
                </div>

                {actionError && <div className="text-[#B52D3D]">{actionError}</div>}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="h-9 px-4 rounded-[10px] border border-black/[0.1] bg-white text-[12px] font-medium"
                >
                  Fermer
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-[10px] bg-[#1C2126] text-white text-[12px] font-medium"
                >
                  Enregistrer l’incident
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Left Inbox List */}
        <aside className="w-[390px] shrink-0 border-r border-black/[0.06] bg-white/80 backdrop-blur-md flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto divide-y divide-black/[0.05]">
            {incidents.map((inc) => {
              const isSel = selected?.id === inc.id;
              return (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => setSelectedIncidentId(inc.id)}
                  className={`w-full text-left px-4 py-3.5 space-y-1.5 transition-colors ${
                    isSel ? 'bg-[#FFF6CD]/75' : 'hover:bg-black/[0.025]'
                  }`}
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
                        label={inc.severity === 'critical' ? 'Critique' : 'Avertiss.'}
                      />
                    </div>
                    <span className="font-mono-tabular text-[11px] text-[#626D71]">
                      {formatSecondsToHMS(inc.reportedAtSec)}
                    </span>
                  </div>

                  <div className="text-[13px] font-semibold text-[#20252A]">{inc.title}</div>
                  <div className="flex items-center justify-between text-[11px] text-[#626D71]">
                    <span className="font-mono-tabular truncate pr-2">
                      {inc.patternHeadsign ?? inc.stopName ?? 'Réseau global'}
                    </span>
                    <span className="font-semibold text-[#20252A] shrink-0">
                      {inc.status === 'open'
                        ? 'Ouvert'
                        : inc.status === 'acknowledged'
                          ? 'Acquitté'
                          : inc.status === 'resolved'
                            ? 'Résolu'
                            : 'Clôturé'}
                    </span>
                  </div>
                </button>
              );
            })}
            {incidents.length === 0 && (
              <div className="p-8 text-center text-[12px] text-[#626D71]">
                Aucun incident ne correspond aux filtres actifs.
              </div>
            )}
          </div>
        </aside>

        {/* Right Detail Workspace */}
        {selected ? (
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-[980px] mx-auto p-6 space-y-5">
              <div className="ct-glass rounded-[16px] overflow-hidden">
                <div className="p-5 border-b border-black/[0.06] flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {selected.routeShortName && (
                        <RouteTag
                          lineCode={selected.routeShortName}
                          colorHex={selected.routeColorHex}
                        />
                      )}
                      <span className="font-mono-tabular text-[12px] text-[#626D71]">
                        {selected.id} · Signalé le {selected.serviceDate} à {formatSecondsToHMS(selected.reportedAtSec)}
                      </span>
                    </div>
                    <h3 className="text-[18px] font-semibold text-[#20252A]">{selected.title}</h3>
                  </div>

                  {/* Lifecycle State Buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleStatusChange('acknowledged')}
                      disabled={!selected.allowedNextStatuses.includes('acknowledged')}
                      className="h-8 px-3 rounded-[10px] border border-black/[0.1] bg-white hover:bg-[#EEF0ED] disabled:opacity-4لیس text-[12px] font-medium"
                    >
                      Acquitter
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusChange('resolved')}
                      disabled={!selected.allowedNextStatuses.includes('resolved')}
                      className="h-8 px-3 rounded-[10px] bg-[#14765A] text-white disabled:opacity-45 text-[12px] font-medium"
                    >
                      Résoudre
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusChange('closed')}
                      disabled={!selected.allowedNextStatuses.includes('closed')}
                      className="h-8 px-3 rounded-[10px] bg-[#1C2126] text-white disabled:opacity-45 text-[12px] font-medium"
                    >
                      Clôturer
                    </button>
                    {selected.allowedNextStatuses.includes('open') && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange('open')}
                        className="h-8 px-3 rounded-[10px] border border-black/[0.1] bg-white text-[12px] font-medium"
                      >
                        Réouvrir
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-5 space-y-3 text-[12px]">
                  <p className="text-[#20252A] leading-relaxed">{selected.description}</p>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-black/[0.06]">
                    <div>
                      <div className="text-[11px] font-semibold text-[#626D71]">Catégorie</div>
                      <div className="mt-0.5 font-medium text-[#20252A]">{selected.category}</div>
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold text-[#626D71]">Arrêt / Localisation</div>
                      <div className="mt-0.5 text-[#20252A]">
                        {selected.stopName ?? selected.stopId ?? 'Ligne / Réseau global'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold text-[#626D71]">Source de preuve</div>
                      <div className="mt-0.5 text-[#286395] font-medium">
                        {selected.evidenceKind === 'manual_operator' ? 'Signalement opérateur' : 'Vérification GTFS'}
                      </div>
                    </div>
                  </div>

                  {selected.routeId && (
                    <div className="pt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => openLineDetail(selected.routeId!)}
                        className="h-7 px-3 rounded-[8px] border border-black/[0.1] bg-white hover:bg-[#F2F4F1] text-[11px] font-medium inline-flex items-center gap-1"
                      >
                        <span>Ouvrir la ligne {selected.routeShortName}</span>
                      </button>
                      {selected.tripId && (
                        <button
                          type="button"
                          onClick={() => openTripDetail(selected.tripId!)}
                          className="h-7 px-3 rounded-[8px] border border-black/[0.1] bg-white hover:bg-[#F2F4F1] text-[11px] font-medium inline-flex items-center gap-1"
                        >
                          <span>Inspecter la course {selected.tripId}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Constraints */}
                <div className="px-5 py-3 border-t border-black/[0.06] bg-black/[0.015] flex items-center justify-between text-[11px] text-[#626D71]">
                  <span>Suivi opérationnel interne — aucune commande terrain automatique.</span>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-[#64748B]">
                      <Lock className="w-3 h-3" /> Holding terminus désactivé
                    </span>
                  </div>
                </div>
              </div>

              {/* Notes & Audit Timeline */}
              <div className="ct-glass rounded-[16px] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-black/[0.06]">
                  <h4 className="text-[13px] font-semibold text-[#20252A]">
                    Notes d’intervention et journal d’audit ({selected.notes.length} notes, {selected.events.length} événements)
                  </h4>
                </div>

                <form onSubmit={handleAddNote} className="p-4 border-b border-black/[0.06] flex gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Ajouter une note d'intervention…"
                    aria-label="Nouvelle note"
                    className="flex-1 h-9 px-3 rounded-[10px] border border-black/[0.1] bg-white text-[12px]"
                  />
                  <button
                    type="submit"
                    className="h-9 px-3.5 rounded-[10px] bg-[#1C2126] text-white text-[12px] font-medium inline-flex items-center gap-1.5"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    <span>Ajouter note</span>
                  </button>
                </form>

                <div className="divide-y divide-black/[0.05]">
                  {selected.notes.map((n) => (
                    <div key={n.id} className="px-5 py-3 text-[12px]">
                      <div className="flex items-center justify-between text-[#626D71] text-[11px]">
                        <span className="font-semibold text-[#20252A]">{n.author}</span>
                        <span className="font-mono-tabular">{n.createdAtIso.replace('T', ' ').slice(0, 16)}</span>
                      </div>
                      <p className="mt-1 text-[#20252A]">{n.body}</p>
                    </div>
                  ))}
                  {selected.notes.length === 0 && (
                    <p className="p-5 text-[12px] text-[#626D71]">Aucune note enregistrée.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-[13px] text-[#626D71]">
            Sélectionnez un incident dans la liste.
          </div>
        )}
      </div>
    </div>
  );
};
