import React, { useMemo, useState } from 'react';
import { Copy, Lock } from 'lucide-react';
import { transitMockAdapter } from '../../data/mockAdapter';
import { PageHeader } from '../../design-system/components/PageHeader';
import { StatusBadge } from '../../design-system/components/StatusBadge';
import { useTransitStore } from '../../store/useTransitStore';
import { BlockGanttChart } from './BlockGanttChart';
import { DemandFrequenciesPanel } from './DemandFrequenciesPanel';
import { PlanValidationApproval } from './PlanValidationApproval';
import { TimetableGrid } from './TimetableGrid';

type PlanTab = 'demand' | 'frequencies' | 'timetables' | 'blocks' | 'validation' | 'approval';

export const ServicePlansView: React.FC = () => {
  const {
    servicePlans,
    activePlanId,
    setActivePlanId,
    clonePlanToDraft,
    updatePlanTripTime,
    assignVehicleToBlock,
    assignTripToBlock,
    updatePlanHeadwayTarget,
    submitPlanApproval,
    patterns,
    rolePreview,
  } = useTransitStore();

  const [tab, setTab] = useState<PlanTab>('blocks');
  const stops = useMemo(() => transitMockAdapter.getStops(), []);
  const lines = useMemo(() => transitMockAdapter.getLines(), []);
  const fleet = useMemo(() => transitMockAdapter.getFleetAssets(), []);

  const activePlan = servicePlans.find((p) => p.id === activePlanId) ?? servicePlans[0];
  const isDraft = activePlan.status === 'draft';

  const tabs: { id: PlanTab; label: string }[] = [
    { id: 'demand', label: 'Demande & couverture' },
    { id: 'frequencies', label: 'Fréquences' },
    { id: 'timetables', label: 'Horaires' },
    { id: 'blocks', label: 'Graphicage' },
    { id: 'validation', label: 'Validation' },
    { id: 'approval', label: 'Approbation' },
  ];

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <PageHeader
        title="Plans de service & Graphicage"
        subtitle="Gestion des versions publiées verrouillées, clonage en brouillon, grilles horaires et affectation des blocs."
        meta={
          <>
            <StatusBadge
              compact
              status={
                activePlan.status === 'published'
                  ? 'normal'
                  : activePlan.status === 'draft'
                    ? 'warning'
                    : 'archived'
              }
              label={
                activePlan.status === 'published'
                  ? 'Publié (lecture seule)'
                  : activePlan.status === 'draft'
                    ? 'Brouillon éditable'
                    : 'Archivé'
              }
            />
            <span className="font-mono-tabular">
              Réseau {activePlan.networkVersion} · {activePlan.calendarLabel} · {activePlan.revision}
            </span>
          </>
        }
        actions={
          <>
            <select
              aria-label="Sélectionner la version du plan de service"
              value={activePlan.id}
              onChange={(e) => setActivePlanId(e.target.value)}
              className="h-9 rounded-[10px] border border-black/[0.1] bg-white px-2.5 text-[12px] font-semibold text-[#20252A]"
            >
              {servicePlans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.version} · {p.name}
                </option>
              ))}
            </select>

            {!isDraft && (
              <>
                <button
                  type="button"
                  onClick={() => clonePlanToDraft(activePlan.id)}
                  className="h-9 px-3.5 rounded-[10px] bg-[#F5C400] hover:bg-[#E2B500] text-[#20252A] text-[12px] font-semibold inline-flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Créer un brouillon à partir de {activePlan.version}</span>
                </button>
                <span className="text-[11px] text-[#626D71] inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  <span>Verrouillé</span>
                </span>
              </>
            )}
          </>
        }
        tabs={
          <div
            role="tablist"
            aria-label="Onglets du plan de service"
            className="inline-flex items-center gap-1 rounded-[11px] bg-black/[0.045] p-1"
          >
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-[8px] text-[12px] font-medium whitespace-nowrap transition-all ${
                  tab === t.id
                    ? 'bg-white text-[#20252A] font-semibold shadow-2xs'
                    : 'text-[#626D71] hover:text-[#20252A]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        }
      />

      {/* Active Tab Content */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {tab === 'demand' && (
          <DemandFrequenciesPanel
            mode="demand"
            plan={activePlan}
            lines={lines}
            stops={stops}
            isDraft={isDraft}
            onUpdateHeadway={(line, min) => updatePlanHeadwayTarget(activePlan.id, line, min)}
          />
        )}
        {tab === 'frequencies' && (
          <DemandFrequenciesPanel
            mode="frequencies"
            plan={activePlan}
            lines={lines}
            stops={stops}
            isDraft={isDraft}
            onUpdateHeadway={(line, min) => updatePlanHeadwayTarget(activePlan.id, line, min)}
          />
        )}
        {tab === 'timetables' && (
          <TimetableGrid
            trips={activePlan.trips}
            patterns={patterns}
            stops={stops}
            isDraft={isDraft}
            onUpdateTripStart={(tripId, startSec) =>
              updatePlanTripTime(activePlan.id, tripId, startSec)
            }
          />
        )}
        {tab === 'blocks' && (
          <BlockGanttChart
            plan={activePlan}
            fleet={fleet}
            isDraft={isDraft}
            onAssignVehicle={(blockId, vehId) =>
              assignVehicleToBlock(activePlan.id, blockId, vehId)
            }
            onAssignTripToBlock={(tripId, blockId) =>
              assignTripToBlock(activePlan.id, tripId, blockId)
            }
          />
        )}
        {tab === 'validation' && (
          <PlanValidationApproval
            mode="validation"
            plan={activePlan}
            rolePreview={rolePreview}
            onApprove={() => submitPlanApproval(activePlan.id)}
          />
        )}
        {tab === 'approval' && (
          <PlanValidationApproval
            mode="approval"
            plan={activePlan}
            rolePreview={rolePreview}
            onApprove={() => submitPlanApproval(activePlan.id)}
          />
        )}
      </div>
    </div>
  );
};
