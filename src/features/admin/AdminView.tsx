import React, { useMemo, useState } from 'react';
import { Lock, Search, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { transitMockAdapter } from '../../data/mockAdapter';
import { PageHeader } from '../../design-system/components/PageHeader';
import { StatusBadge } from '../../design-system/components/StatusBadge';
import { useTransitStore } from '../../store/useTransitStore';
import type { StaffRole, TeamMember } from '../../types/transit';

type AdminTab = 'members' | 'models' | 'status' | 'audit';

const ROLE_LABELS: Record<StaffRole, string> = {
  admin: 'Administrateur',
  planner: 'Planificateur',
  dispatcher: 'Régulateur',
  ops_manager: 'Resp. exploitation',
};

export const AdminView: React.FC = () => {
  const { rolePreview, setRolePreview, auditLog } = useTransitStore();
  const [tab, setTab] = useState<AdminTab>('members');
  const [members, setMembers] = useState<TeamMember[]>(() => transitMockAdapter.getTeamMembers());
  const models = useMemo(() => transitMockAdapter.getModelRegistry(), []);

  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | StaffRole>('ALL');
  const [pendingRoleChange, setPendingRoleChange] = useState<{
    member: TeamMember;
    nextRole: StaffRole;
  } | null>(null);
  const [accessDeniedTest, setAccessDeniedTest] = useState<string | null>(null);

  const filteredMembers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      if (roleFilter !== 'ALL' && m.role !== roleFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.department.toLowerCase().includes(q)
      );
    });
  }, [members, query, roleFilter]);

  const confirmRoleEdit = () => {
    if (!pendingRoleChange) return;
    if (rolePreview !== 'admin') {
      setAccessDeniedTest(
        `Accès refusé (aperçu ${ROLE_LABELS[rolePreview]}) : seul le rôle Administrateur peut modifier les habilitations.`
      );
      setPendingRoleChange(null);
      return;
    }
    setMembers((prev) =>
      prev.map((m) =>
        m.id === pendingRoleChange.member.id ? { ...m, role: pendingRoleChange.nextRole } : m
      )
    );
    setAccessDeniedTest(null);
    setPendingRoleChange(null);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <PageHeader
        title="Administration & Gouvernance"
        subtitle="Habilitations aperçu local, registre des modèles XGBoost consultatifs, transparence architecture et journal d’audit."
        meta={
          <span>Aucune authentification réelle · Aperçu de permissions local ({ROLE_LABELS[rolePreview]})</span>
        }
        tabs={
          <div
            role="tablist"
            aria-label="Sections administration"
            className="inline-flex flex-wrap items-center gap-1 rounded-[11px] bg-black/[0.045] p-1"
          >
            {(
              [
                ['members', 'Membres & rôles'],
                ['models', 'Registre des modèles'],
                ['status', 'État prototype'],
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
          {tab === 'members' && (
            <>
              {accessDeniedTest && (
                <div className="rounded-[12px] border border-[#ECC1C6] bg-[#FCECEF] p-3.5 text-[12px] text-[#B52D3D] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>{accessDeniedTest}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAccessDeniedTest(null)}
                    className="text-[11px] underline font-semibold"
                  >
                    Masquer
                  </button>
                </div>
              )}

              <div className="ct-glass rounded-[16px] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative w-64">
                      <Search className="w-3.5 h-3.5 text-[#626D71] absolute left-2.5 top-2.5" />
                      <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Nom, e-mail, service..."
                        aria-label="Filtrer les membres"
                        className="w-full h-8 pl-8 pr-2.5 rounded-[10px] border border-black/[0.1] bg-white text-[12px]"
                      />
                    </div>
                    <select
                      aria-label="Filtrer par rôle"
                      value={roleFilter}
                      onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
                      className="h-8 rounded-[10px] border border-black/[0.1] bg-white px-2.5 text-[12px]"
                    >
                      <option value="ALL">Tous les rôles</option>
                      <option value="admin">Administrateur</option>
                      <option value="planner">Planificateur</option>
                      <option value="dispatcher">Régulateur</option>
                      <option value="ops_manager">Resp. exploitation</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setRolePreview('dispatcher');
                      setAccessDeniedTest(
                        'Exemple d’accès refusé : l’aperçu Régulateur ne peut ni publier un plan de service, ni modifier le registre de rôles.'
                      );
                    }}
                    className="h-8 px-3 rounded-[10px] border border-[#ECC1C6] bg-[#FCECEF] text-[#B52D3D] text-[12px] font-medium inline-flex items-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Tester exemple accès refusé</span>
                  </button>
                </div>

                <table className="w-full text-left border-collapse text-[12px]">
                  <thead className="bg-black/[0.02] border-b border-black/[0.06] text-[#626D71] text-[11px]">
                    <tr>
                      <th className="py-2.5 px-5 font-medium">Membre</th>
                      <th className="py-2.5 px-3 font-medium">Service</th>
                      <th className="py-2.5 px-3 font-medium">Rôle attribué</th>
                      <th className="py-2.5 px-3 font-medium">Statut</th>
                      <th className="py-2.5 px-5 text-right font-medium">Dernière activité</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.05]">
                    {filteredMembers.map((m) => (
                      <tr key={m.id} className="h-12 hover:bg-black/[0.02]">
                        <td className="px-5">
                          <div className="font-medium text-[#20252A]">{m.name}</div>
                          <div className="text-[11px] text-[#626D71]">{m.email}</div>
                        </td>
                        <td className="px-3 text-[#626D71]">{m.department}</td>
                        <td className="px-3">
                          <select
                            aria-label={`Rôle de ${m.name}`}
                            value={m.role}
                            onChange={(e) =>
                              setPendingRoleChange({
                                member: m,
                                nextRole: e.target.value as StaffRole,
                              })
                            }
                            className="h-7 rounded-[8px] border border-black/[0.1] bg-white px-2 text-[12px] font-medium"
                          >
                            {Object.entries(ROLE_LABELS).map(([k, lbl]) => (
                              <option key={k} value={k}>
                                {lbl}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3">
                          <StatusBadge
                            compact
                            status={m.status === 'active' ? 'normal' : 'info'}
                            label={m.status === 'active' ? 'Actif' : 'Invité'}
                          />
                        </td>
                        <td className="px-5 text-right text-[#626D71]">{m.lastActive}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {tab === 'models' && (
            <div className="ct-glass rounded-[16px] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-black/[0.06]">
                <h3 className="text-[14px] font-semibold text-[#20252A]">
                  Registre des modèles XGBoost (consultatif uniquement)
                </h3>
              </div>
              <div className="divide-y divide-black/[0.05]">
                {models.map((mdl) => (
                  <div key={mdl.id} className="p-5 flex flex-wrap items-start justify-between gap-3 text-[12px]">
                    <div className="space-y-1 max-w-xl">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#20252A]">{mdl.name}</span>
                        <span className="font-mono-tabular text-[11px] text-[#626D71]">{mdl.version}</span>
                        <StatusBadge compact status="info" label="Consultatif actif" />
                      </div>
                      <div className="text-[#626D71]">{mdl.scope}</div>
                      <div className="text-[11px] text-[#626D71]">{mdl.notes}</div>
                    </div>
                    <div className="text-right font-mono-tabular space-y-0.5">
                      <div>MAE : <strong>{mdl.maeSec} s</strong></div>
                      <div>Couverture : <strong className="text-[#14765A]">{mdl.coveragePct} %</strong></div>
                      <div className="text-[11px] text-[#626D71]">Seuil fraîcheur : {mdl.maxStalenessSec} s</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'status' && (
            <div className="ct-glass rounded-[16px] overflow-hidden text-[12px]">
              <div className="px-5 py-4 border-b border-black/[0.06]">
                <h3 className="text-[14px] font-semibold text-[#20252A]">
                  État technique du prototype (transparence architecture)
                </h3>
                <p className="text-[#626D71] mt-1">
                  Cette application est un prototype frontend autonome alimenté par des jeux de
                  données locaux typés. Aucun backend Spring Boot, base PostgreSQL/MongoDB ou moteur
                  SUMO/OR-Tools n’est connecté dans cet aperçu.
                </p>
              </div>
              <div className="divide-y divide-black/[0.05]">
                {[
                  ['Adaptateur de données local (mockAdapter)', 'Actif (fixtures déterministes)'],
                  ['Spring Boot / PostgreSQL / MongoDB', 'Non connecté (hors périmètre maquette)'],
                  ['Python SUMO / TraCI / OR-Tools CP-SAT', 'Non connecté (résultats 72D archivés)'],
                  ['Authentification OIDC / SSO', 'Non connectée (aperçu de rôle local)'],
                ].map(([comp, st]) => (
                  <div key={comp} className="px-5 py-3 flex justify-between">
                    <span className="font-medium text-[#20252A]">{comp}</span>
                    <span className="text-[#626D71]">{st}</span>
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
                    <th className="py-2.5 px-3 font-medium">Acteur</th>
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
                          status={a.outcome === 'denied_demo' ? 'critical' : 'normal'}
                          label={a.outcome === 'denied_demo' ? 'Refusé (aperçu)' : 'Local'}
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

      {/* Confirmation Dialog for Role Change */}
      {pendingRoleChange && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmer modification de rôle"
          className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md ct-glass rounded-[18px] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-semibold text-[#20252A]">
                Confirmer la modification de rôle
              </h3>
              <button
                type="button"
                onClick={() => setPendingRoleChange(null)}
                className="p-1.5 rounded-[9px] hover:bg-black/[0.05]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[12px] text-[#626D71]">
              Modifier le rôle de <strong className="text-[#20252A]">{pendingRoleChange.member.name}</strong>{' '}
              vers <strong>{ROLE_LABELS[pendingRoleChange.nextRole]}</strong> ?
              {rolePreview !== 'admin' && (
                <span className="block mt-2 text-[#B52D3D] font-medium">
                  Attention : votre aperçu actuel ({ROLE_LABELS[rolePreview]}) n’est pas Administrateur —
                  cette action illustrera un refus de permission.
                </span>
              )}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingRoleChange(null)}
                className="h-8 px-3 rounded-[10px] border border-black/[0.1] text-[12px] font-medium"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmRoleEdit}
                className="h-8 px-3.5 rounded-[10px] bg-[#F5C400] hover:bg-[#E2B500] text-[#20252A] text-[12px] font-semibold inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Confirmer</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
