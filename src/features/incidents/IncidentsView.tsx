import React, { useMemo, useState } from 'react';
import { Check, Lock, Megaphone, MessageSquarePlus, X } from 'lucide-react';
import { PageHeader } from '../../design-system/components/PageHeader';
import { RouteTag } from '../../design-system/components/RouteTag';
import { StatusBadge } from '../../design-system/components/StatusBadge';
import { formatFreshness, formatSecondsToHMS } from '../../lib/timeFormat';
import { useTransitStore } from '../../store/useTransitStore';

export const IncidentsView: React.FC = () => {
  const {
    incidents,
    simClockSec,
    updateIncidentStatus,
    addIncidentNote,
    toggleIncidentPublicAlert,
  } = useTransitStore();

  const [selectedId, setSelectedId] = useState<string>(incidents[0]?.id ?? '');
  const [filterEvidence, setFilterEvidence] = useState<'all' | 'observed' | 'forecast_risk'>('all');
  const [noteInput, setNoteInput] = useState('');
  const [showPublicPreview, setShowPublicPreview] = useState(false);

  const filtered = useMemo(
    () =>
      incidents.filter((i) =>
        filterEvidence === 'all' ? true : i.evidenceKind === filterEvidence
      ),
    [incidents, filterEvidence]
  );

  const selected = incidents.find((i) => i.id === selectedId) ?? filtered[0] ?? null;

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !noteInput.trim()) return;
    addIncidentNote(selected.id, noteInput.trim());
    setNoteInput('');
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <PageHeader
        title="Incidents & Perturbations"
        subtitle="Séparation stricte entre anomalies AVL observées et risques prévus consultatifs."
        meta={
          <>
            <span className="font-mono-tabular font-semibold text-[#20252A]">
              {filtered.length} événement(s)
            </span>
            <span aria-hidden="true">·</span>
            <span>Diffusion voyageurs locale démo</span>
          </>
        }
        tabs={
          <div
            className="inline-flex items-center gap-1 rounded-[11px] bg-black/[0.045] p-1"
            role="group"
            aria-label="Filtrer par nature de preuve"
          >
            {(
              [
                ['all', 'Tous'],
                ['observed', 'Observés AVL'],
                ['forecast_risk', 'Risques prévus'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFilterEvidence(val)}
                className={`h-7 px-3 rounded-[8px] text-[12px] font-medium transition-all ${
                  filterEvidence === val
                    ? 'bg-white text-[#20252A] font-semibold shadow-2xs'
                    : 'text-[#626D71] hover:text-[#20252A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Incident Inbox */}
        <aside className="w-[380px] shrink-0 border-r border-black/[0.06] bg-white/75 backdrop-blur-md flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto divide-y divide-black/[0.05]">
            {filtered.map((inc) => {
              const isSel = selected?.id === inc.id;
              const age = Math.max(0, simClockSec - inc.detectedAtSec);
              return (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => setSelectedId(inc.id)}
                  className={`w-full text-left px-4 py-3.5 space-y-1.5 transition-colors ${
                    isSel ? 'bg-[#FFF6CD]/75' : 'hover:bg-black/[0.025]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <RouteTag lineCode={inc.lineCode} size="sm" />
                      <StatusBadge
                        compact
                        status={inc.severity === 'critical' ? 'critical' : 'warning'}
                        label={inc.severity === 'critical' ? 'Critique' : 'Avertissement'}
                      />
                      <span className="text-[11px] font-medium text-[#626D71]">
                        {inc.evidenceKind === 'observed' ? 'Observé' : 'Risque prévu'}
                      </span>
                    </div>
                    <span className="font-mono-tabular text-[11px] text-[#626D71]">
                      {formatFreshness(age)}
                    </span>
                  </div>

                  <div className="text-[13px] font-semibold text-[#20252A]">{inc.titleFr}</div>
                  <div className="flex items-center justify-between text-[11px] text-[#626D71]">
                    <span className="font-mono-tabular">
                      {inc.vehicleId ?? inc.patternId} · {inc.tripId ?? '—'}
                    </span>
                    <span className="font-semibold text-[#20252A]">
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
          </div>
        </aside>

        {/* Right Detail Workspace */}
        {selected ? (
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-[960px] mx-auto p-6 space-y-6">
              <div className="ct-glass rounded-[16px] overflow-hidden">
                <div className="p-5 border-b border-black/[0.06] flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <RouteTag lineCode={selected.lineCode} />
                      <span className="font-mono-tabular text-[12px] text-[#626D71]">
                        {selected.id} · Détecté à {formatSecondsToHMS(selected.detectedAtSec)}
                      </span>
                    </div>
                    <h3 className="text-[18px] font-semibold text-[#20252A]">{selected.titleFr}</h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateIncidentStatus(selected.id, 'acknowledged')}
                      disabled={selected.status !== 'open'}
                      className="h-8 px-3 rounded-[10px] border border-black/[0.1] bg-white hover:bg-[#EEF0ED] disabled:opacity-45 text-[12px] font-medium"
                    >
                      Acquitter
                    </button>
                    <button
                      type="button"
                      onClick={() => updateIncidentStatus(selected.id, 'resolved')}
                      disabled={selected.status === 'resolved' || selected.status === 'closed'}
                      className="h-8 px-3 rounded-[10px] bg-[#14765A] text-white disabled:opacity-45 text-[12px] font-medium"
                    >
                      Résoudre
                    </button>
                    <button
                      type="button"
                      onClick={() => updateIncidentStatus(selected.id, 'closed')}
                      disabled={selected.status === 'closed'}
                      className="h-8 px-3 rounded-[10px] bg-[#1C2126] text-white disabled:opacity-45 text-[12px] font-medium"
                    >
                      Clôturer
                    </button>
                  </div>
                </div>

                {/* Single-elevation metric summary strip */}
                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-black/[0.06] text-[12px]">
                  <div className="p-5">
                    <div className="text-[11px] font-semibold text-[#626D71]">
                      Mesure & évidence ({selected.evidenceKind === 'observed' ? 'Observé' : 'Risque prévu'})
                    </div>
                    <div className="mt-1 font-medium text-[#20252A]">{selected.metricSummary}</div>
                  </div>
                  <div className="p-5">
                    <div className="text-[11px] font-semibold text-[#626D71]">Règle / seuil</div>
                    <div className="mt-1 text-[#20252A]">{selected.thresholdRule}</div>
                  </div>
                </div>

                {/* Public Alert Preview Trigger & Disabled Field Commands */}
                <div className="px-5 py-3.5 border-t border-black/[0.06] bg-black/[0.015] flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setShowPublicPreview(true)}
                    className="h-9 px-3.5 rounded-[10px] bg-[#F5C400] hover:bg-[#E2B500] text-[#20252A] text-[12px] font-semibold inline-flex items-center gap-1.5"
                  >
                    <Megaphone className="w-3.5 h-3.5" />
                    <span>
                      Aperçu alerte voyageurs ({selected.publicPublished ? 'Publiée démo' : 'Non publiée'})
                    </span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled
                      title="Retenue intermédiaire désactivée : protocole expérimental fixe par défaut"
                      className="h-8 px-2.5 rounded-[10px] border border-black/[0.08] bg-black/[0.03] text-[#64748B] text-[11px] inline-flex items-center gap-1 cursor-not-allowed"
                    >
                      <Lock className="w-3 h-3" />
                      <span>Retenue au terminus (désactivée)</span>
                    </button>
                    <button
                      type="button"
                      disabled
                      title="Aucune commande terrain ou déviation automatique supportée dans le prototype"
                      className="h-8 px-2.5 rounded-[10px] border border-black/[0.08] bg-black/[0.03] text-[#64748B] text-[11px] inline-flex items-center gap-1 cursor-not-allowed"
                    >
                      <Lock className="w-3 h-3" />
                      <span>Déviation (non supportée)</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Notes & Timeline */}
              <div className="ct-glass rounded-[16px] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-black/[0.06]">
                  <h4 className="text-[13px] font-semibold text-[#20252A]">
                    Journal et notes d’exploitation ({selected.notes.length})
                  </h4>
                </div>

                <form onSubmit={handleAddNote} className="p-4 border-b border-black/[0.06] flex gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Ajouter une observation locale..."
                    aria-label="Nouvelle note d'incident"
                    className="flex-1 h-9 px-3 rounded-[10px] border border-black/[0.1] bg-white text-[12px]"
                  />
                  <button
                    type="submit"
                    className="h-9 px-3.5 rounded-[10px] bg-[#1C2126] text-white text-[12px] font-medium inline-flex items-center gap-1.5"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    <span>Ajouter</span>
                  </button>
                </form>

                {selected.notes.length === 0 ? (
                  <p className="p-5 text-[12px] text-[#626D71]">
                    Aucune note enregistrée pour cet incident.
                  </p>
                ) : (
                  <div className="divide-y divide-black/[0.05]">
                    {selected.notes.map((n) => (
                      <div key={n.id} className="px-5 py-3 text-[12px]">
                        <div className="flex items-center justify-between text-[#626D71] text-[11px]">
                          <span className="font-semibold text-[#20252A]">
                            {n.author} ({n.role})
                          </span>
                          <span className="font-mono-tabular">{n.time}</span>
                        </div>
                        <p className="mt-1 text-[#20252A]">{n.text}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-[13px] text-[#626D71]">
            Sélectionnez un incident.
          </div>
        )}
      </div>

      {/* Public Alert Preview Modal */}
      {showPublicPreview && selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu publication alerte voyageurs"
          className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg ct-glass rounded-[18px] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-semibold text-[#20252A]">
                Aperçu alerte Espace Voyageur (démo)
              </h3>
              <button
                type="button"
                onClick={() => setShowPublicPreview(false)}
                className="p-1.5 rounded-[9px] hover:bg-black/[0.05]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-[12px] border border-[#ECCBA6] bg-[#FDF3E7]/90 p-3.5 space-y-2 text-[12px]">
              <div>
                <div className="text-[11px] font-semibold text-[#A85A16]">Français</div>
                <div className="text-[#20252A] mt-0.5">{selected.publicMessageFr}</div>
              </div>
              <div dir="rtl" className="pt-2 border-t border-[#ECCBA6]/60 text-right">
                <div className="text-[11px] font-semibold text-[#A85A16]">العربية</div>
                <div className="text-[#20252A] mt-0.5">{selected.publicMessageAr}</div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-[11px] text-[#626D71]">
                Diffusion locale uniquement dans l’Espace Voyageur.
              </span>
              <button
                type="button"
                onClick={() => {
                  toggleIncidentPublicAlert(selected.id, !selected.publicPublished);
                  setShowPublicPreview(false);
                }}
                className="h-9 px-4 rounded-[10px] bg-[#F5C400] hover:bg-[#E2B500] text-[#20252A] text-[12px] font-semibold inline-flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {selected.publicPublished ? 'Retirer de l’Espace Voyageur' : 'Confirmer publication démo'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
