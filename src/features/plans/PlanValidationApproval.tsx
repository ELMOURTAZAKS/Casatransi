import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { StatusBadge } from '../../design-system/components/StatusBadge';
import { validateServicePlan } from '../../lib/scheduleValidation';
import type { ServicePlan, StaffRole } from '../../types/transit';

interface PlanValidationApprovalProps {
  mode: 'validation' | 'approval';
  plan: ServicePlan;
  rolePreview: StaffRole;
  onApprove: () => { ok: boolean; reason?: string };
}

export const PlanValidationApproval: React.FC<PlanValidationApprovalProps> = ({
  mode,
  plan,
  rolePreview,
  onApprove,
}) => {
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const issues = useMemo(() => validateServicePlan(plan, 300), [plan]);

  if (mode === 'validation') {
    const errors = issues.filter((i) => i.severity === 'error');
    const warnings = issues.filter((i) => i.severity === 'warning');
    return (
      <div className="flex-1 overflow-auto p-5">
        <div className="max-w-4xl ct-glass rounded-[18px] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-[#20252A]">
                Rapport de validation locale — {plan.version} ({plan.revision})
              </h2>
              <p className="text-[12px] text-[#626D71] mt-0.5">
                Vérifications déterministes : monotonie des horaires, battement minimal (5 min),
                conflits véhicule et courses non affectées.
              </p>
            </div>
            <StatusBadge
              status={errors.length > 0 ? 'critical' : warnings.length > 0 ? 'warning' : 'normal'}
              label={`${errors.length} erreur(s) · ${warnings.length} avertissement(s)`}
            />
          </div>

          {issues.length === 0 ? (
            <div className="rounded-[12px] border border-[#BBDED1] bg-[#E7F4EF] p-4 text-[13px] text-[#14765A] flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>Toutes les vérifications structurelles locales sont conformes.</span>
            </div>
          ) : (
            <div className="divide-y divide-[#EEF0ED] border border-[#DDE1DE] bg-white/85 rounded-[14px] overflow-hidden">
              {issues.map((iss) => (
                <div key={iss.id} className="px-3.5 py-2.5 flex items-start gap-2.5 text-[12px]">
                  <AlertCircle
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      iss.severity === 'error' ? 'text-[#B52D3D]' : 'text-[#A85A16]'
                    }`}
                  />
                  <div className="flex-1">
                    <div className="font-medium text-[#20252A]">{iss.message}</div>
                    <div className="text-[11px] text-[#626D71] mt-0.5">
                      Catégorie : {iss.category} {iss.refId ? `· Réf. ${iss.refId}` : ''}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const canApprove = rolePreview !== 'dispatcher';
  const errorsCount = issues.filter((i) => i.severity === 'error').length;

  const handleAction = () => {
    const res = onApprove();
    setFeedback({
      ok: res.ok,
      text: res.ok
        ? 'Brouillon approuvé localement (aperçu). Le run d’exploitation actif demeure inchangé.'
        : (res.reason ?? 'Action refusée.'),
    });
  };

  return (
    <div className="flex-1 overflow-auto p-5">
      <div className="max-w-3xl ct-glass rounded-[18px] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-[#20252A]">
              Approbation et publication (aperçu de gouvernance)
            </h2>
            <p className="text-[12px] text-[#626D71] mt-0.5">
              Une publication en prototype ne modifie jamais le run actif en cours d’observation.
            </p>
          </div>
          <StatusBadge
            status={
              plan.approvalState === 'approved'
                ? 'normal'
                : plan.approvalState === 'pending_review'
                  ? 'warning'
                  : 'unknown'
            }
            label={
              plan.approvalState === 'approved'
                ? 'Approuvé'
                : plan.approvalState === 'pending_review'
                  ? 'En révision'
                  : 'Non soumis'
            }
          />
        </div>

        <div className="rounded-[14px] border border-[#DDE1DE] bg-white/80 p-4 space-y-2 text-[12px]">
          <div className="flex justify-between">
            <span className="text-[#626D71]">Version / Révision exacte</span>
            <span className="font-mono-tabular font-semibold text-[#20252A]">
              {plan.version} · {plan.revision}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#626D71]">Version réseau associée</span>
            <span className="font-mono-tabular text-[#20252A]">{plan.networkVersion}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#626D71]">Calendrier</span>
            <span className="text-[#20252A]">{plan.calendarLabel}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#626D71]">Rôle preview actif</span>
            <span className="font-semibold text-[#20252A]">{rolePreview}</span>
          </div>
        </div>

        {!canApprove && (
          <div className="rounded-[12px] border border-[#ECCBA6] bg-[#FDF3E7] p-3 text-[12px] text-[#A85A16] flex items-start gap-2">
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Le rôle <strong>Régulateur</strong> est restreint en approbation de plan. Changez
              l’aperçu de rôle vers <strong>Planificateur</strong> ou{' '}
              <strong>Resp. exploitation</strong> dans la barre supérieure (ou testez le refus ci-dessous).
            </span>
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={errorsCount > 0 || plan.approvalState === 'approved'}
            onClick={handleAction}
            className="h-9 px-4 rounded-[11px] bg-[#F5C400] hover:bg-[#E2B500] disabled:bg-[#EEF0ED] disabled:text-[#64748B] text-[#20252A] text-[13px] font-semibold inline-flex items-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>
              {plan.approvalState === 'approved'
                ? 'Plan déjà approuvé'
                : 'Approuver le plan (aperçu local)'}
            </span>
          </button>
        </div>

        {feedback && (
          <div
            className={`rounded-[12px] border p-3 text-[12px] ${
              feedback.ok
                ? 'border-[#BBDED1] bg-[#E7F4EF] text-[#14765A]'
                : 'border-[#ECC1C6] bg-[#FCECEF] text-[#B52D3D]'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>
    </div>
  );
};
