import React, { useEffect, useState } from 'react';
import { StatusBadge } from '../../design-system/components/StatusBadge';
import { PageHeader } from '../../design-system/components/PageHeader';
import { transitApi } from '../../lib/api/transitApi';
import { useTransitStore } from '../../store/useTransitStore';
import type { NetworkMetaDto, PredictionStatusDto } from '../../types/api';

type AdminTab = 'models' | 'status' | 'audit';

export const AdminView: React.FC = () => {
  const { auditLog } = useTransitStore();
  const [tab, setTab] = useState<AdminTab>('models');
  const [predStatus, setPredStatus] = useState<PredictionStatusDto | null>(null);
  const [networkMeta, setNetworkMeta] = useState<NetworkMetaDto | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      transitApi.getPredictionStatus(controller.signal),
      transitApi.getNetworkMeta(controller.signal),
    ])
      .then(([p, m]) => {
        setPredStatus(p);
        setNetworkMeta(m);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <PageHeader
        title="Administration & Modèles"
        subtitle="Registre des contrats XGBoost consultatifs, état du backend Node/Express + GTFS et journal d’audit local."
        meta={
          <span>Démonstration locale sans authentification ni gestion des comptes</span>
        }
        tabs={
          <div
            role="tablist"
            aria-label="Sections administration"
            className="inline-flex flex-wrap items-center gap-1 rounded-[11px] bg-black/[0.045] p-1"
          >
            {(
              [
                ['models', 'Contrats modèles XGBoost'],
                ['status', 'État architecture & GTFS'],
                ['audit', 'Journal d’audit'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`px-3 py-1.5 rounded-[8px] text-[12px] font-medium transition-all ${
                  tab === id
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

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[1360px] mx-auto p-6 space-y-5">
          {tab === 'models' && (
            <div className="space-y-5">
              <div className="ct-glass rounded-[16px] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[14px] font-semibold text-[#20252A]">
                      Contrats XGBoost (adaptateur externe FastAPI · optionnel)
                    </h3>
                    <p className="text-[11px] text-[#626D71] mt-0.5">
                      Aucune variable d’environnement ni clé requise pour le fonctionnement du réseau GTFS.
                    </p>
                  </div>
                  <StatusBadge
                    compact
                    status={predStatus?.available ? 'normal' : 'unknown'}
                    label={predStatus?.available ? 'FastAPI connecté' : 'Service optionnel indisponible'}
                  />
                </div>
                <div className="divide-y divide-black/[0.05]">
                  {(predStatus?.models ?? []).map((mdl) => (
                    <div key={mdl.id} className="p-5 flex flex-wrap items-start justify-between gap-3 text-[12px]">
                      <div className="space-y-1 max-w-2xl">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tabular font-semibold text-[#20252A]">{mdl.id}</span>
                          <StatusBadge
                            compact
                            status={mdl.status === 'online' ? 'normal' : 'unknown'}
                            label={mdl.status === 'online' ? 'Actif' : 'Indisponible'}
                          />
                        </div>
                        <div className="text-[#626D71]">{mdl.description}</div>
                        {mdl.unavailableReason && (
                          <div className="text-[11px] text-[#A85A16]">{mdl.unavailableReason}</div>
                        )}
                      </div>
                      <div className="text-right font-mono-tabular text-[11px] text-[#626D71]">
                        <div>Cible : {mdl.target}</div>
                        <div>Domaine : {mdl.trainingDomain}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {(predStatus?.publicModelInvestigation?.length ?? 0) > 0 && (
                <div className="ct-glass rounded-[16px] overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-black/[0.06]">
                    <h3 className="text-[14px] font-semibold text-[#20252A]">
                      Évaluation de compatibilité des modèles publics XGBoost / GBDT
                    </h3>
                    <p className="text-[11px] text-[#626D71] mt-0.5">
                      Vérification des dépôts publics GitHub et HuggingFace avant toute substitution de poids.
                    </p>
                  </div>
                  <div className="divide-y divide-black/[0.05]">
                    {predStatus?.publicModelInvestigation?.map((item) => (
                      <div key={item.source} className="p-5 flex flex-wrap items-start justify-between gap-3 text-[12px]">
                        <div className="space-y-1 max-w-3xl">
                          <div className="font-semibold text-[#20252A]">{item.source}</div>
                          <div className="text-[#626D71]">{item.finding}</div>
                        </div>
                        <div className="text-right font-mono-tabular text-[11px] text-[#626D71] shrink-0">
                          <div>{item.modelFamily}</div>
                          <div className="text-[#A85A16]">Non compatible C_full</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'status' && (
            <div className="ct-glass rounded-[16px] overflow-hidden text-[12px]">
              <div className="px-5 py-4 border-b border-black/[0.06]">
                <h3 className="text-[14px] font-semibold text-[#20252A]">
                  État technique du prototype (Node.js / Express + node-gtfs SQLite)
                </h3>
                <p className="text-[#626D71] mt-1">
                  Démarrage autonome sans configuration manuelle : téléchargement automatique du flux public
                  Casablanca GTFS et indexation SQLite via BlinkTagInc/node-gtfs.
                </p>
              </div>
              <div className="divide-y divide-black/[0.05]">
                {[
                  [
                    'Backend API modulaire (Express + node-gtfs + node:sqlite)',
                    'Actif (/api/v1/transport, scheduling, telemetry, prediction, analytics)',
                  ],
                  [
                    'Jeu GTFS Casablanca importé automatiquement',
                    networkMeta?.validation
                      ? `${networkMeta.validation.counts.routes} lignes · ${networkMeta.validation.counts.stops} arrêts · ${networkMeta.validation.counts.tripsValidMonotonic} courses valides (${networkMeta.provenance?.mobilityDatabaseFeedId ?? 'mdb-3463'})`
                      : 'Chargement…',
                  ],
                  [
                    'Validateur canonique MobilityData Java',
                    'Non exécuté (JRE absent — validation node-gtfs + TypeScript exécutée)',
                  ],
                  [
                    'Compagnon Python (XGBoost FastAPI / SUMO / OR-Tools CP-SAT)',
                    predStatus?.endpointConfigured
                      ? predStatus.message
                      : 'Optionnel non configuré (fonctionnement nominal sans prédiction ML fictive)',
                  ],
                  [
                    'Spring Boot 3 / PostgreSQL / MongoDB',
                    'Différé hors conteneur AI Studio (Java/Docker absents)',
                  ],
                ].map(([comp, st]) => (
                  <div key={comp} className="px-5 py-3 flex justify-between gap-4">
                    <span className="font-medium text-[#20252A]">{comp}</span>
                    <span className="text-[#626D71] text-right">{st}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'audit' && (
            <div className="ct-glass rounded-[16px] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-black/[0.06]">
                <h3 className="text-[14px] font-semibold text-[#20252A]">
                  Journal d’audit local ({auditLog.length})
                </h3>
              </div>
              <table className="w-full text-left border-collapse text-[12px]">
                <thead className="bg-black/[0.02] border-b border-black/[0.06] text-[#626D71] text-[11px]">
                  <tr>
                    <th className="py-2.5 px-5 font-medium">Heure</th>
                    <th className="py-2.5 px-3 font-medium">Source</th>
                    <th className="py-2.5 px-3 font-medium">Action</th>
                    <th className="py-2.5 px-3 font-medium">Cible</th>
                    <th className="py-2.5 px-5 font-medium">Résultat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  {auditLog.map((a) => (
                    <tr key={a.id} className="h-10">
                      <td className="px-5 font-mono-tabular text-[#626D71]">{a.timestamp}</td>
                      <td className="px-3 font-medium text-[#20252A]">{a.actor}</td>
                      <td className="px-3 text-[#20252A]">{a.action}</td>
                      <td className="px-3 font-mono-tabular text-[#626D71]">{a.target}</td>
                      <td className="px-5">
                        <StatusBadge
                          compact
                          status="normal"
                          label={a.outcome === 'validated' ? 'Validé' : 'Local'}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
