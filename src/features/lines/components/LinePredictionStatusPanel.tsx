import React, { useState } from 'react';
import { Cpu, RefreshCw } from 'lucide-react';
import { StatusBadge } from '../../../design-system/components/StatusBadge';
import { transitApi } from '../../../lib/api/transitApi';
import type {
  PredictionEtaResponseDto,
  PredictionStatusDto,
  RoutePatternDetailDto,
} from '../../../types/api';

interface LinePredictionStatusPanelProps {
  status: PredictionStatusDto | null;
  pattern: RoutePatternDetailDto;
  clockSec: number;
}

export const LinePredictionStatusPanel: React.FC<LinePredictionStatusPanelProps> = ({
  status,
  pattern,
  clockSec,
}) => {
  const [testing, setTesting] = useState(false);
  const [lastProbe, setLastProbe] = useState<PredictionEtaResponseDto | null>(null);

  const handleTestAdapter = async () => {
    const firstStop = pattern.stops[0];
    const nextStop = pattern.stops[1];
    const terminalStop = pattern.stops[pattern.stops.length - 1];
    if (!firstStop) return;

    setTesting(true);
    try {
      const res = await transitApi.requestPredictionEta({
        routeId: pattern.routeId,
        patternId: pattern.patternId,
        currentStopId: firstStop.stopId,
        nextStopId: nextStop?.stopId,
        terminalStopId: terminalStop?.stopId,
        asOfSec: clockSec,
        progressRatio: 0.25,
        modelScope: 'both',
      });
      setLastProbe(res);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="ct-glass rounded-[16px] overflow-hidden">
      <div className="px-4 py-3 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[#20252A]" />
          <h3 className="text-[13px] font-semibold text-[#20252A]">
            Adaptateur ETA XGBoost (Python FastAPI)
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge
            compact
            status={status?.available ? 'normal' : 'unknown'}
            label={status?.available ? 'FastAPI connecté' : 'Indisponible'}
          />
          <button
            type="button"
            onClick={handleTestAdapter}
            disabled={testing}
            className="h-7 px-2.5 rounded-[8px] border border-black/[0.1] bg-white hover:bg-[#F2F4F1] text-[11px] font-medium text-[#20252A] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3 h-3 ${testing ? 'animate-spin' : ''}`} />
            <span>Tester contrat ETA</span>
          </button>
        </div>
      </div>

      <div className="p-4 space-y-3 text-[12px]">
        <p className="text-[#626D71] leading-snug">
          {status?.message ??
            'Vérification de la disponibilité des modèles XGBoost externes…'}
        </p>

        <div className="divide-y divide-black/[0.05] rounded-[12px] border border-black/[0.06] bg-white/70">
          {(status?.models ?? []).map((mdl) => (
            <div key={mdl.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-mono-tabular text-[11px] font-semibold text-[#20252A]">
                  {mdl.id}
                </div>
                <div className="text-[11px] text-[#626D71] truncate">{mdl.description}</div>
              </div>
              <StatusBadge
                compact
                status={mdl.status === 'online' ? 'normal' : 'unknown'}
                label={mdl.status === 'online' ? 'Actif' : 'Indisponible'}
              />
            </div>
          ))}
        </div>

        {(status?.publicModelInvestigation?.length ?? 0) > 0 && !status?.available && (
          <details className="rounded-[10px] border border-black/[0.06] bg-white/55 px-3 py-2 text-[11px] text-[#626D71]">
            <summary className="cursor-pointer font-medium text-[#20252A] select-none">
              Audit modèles publics XGBoost ({status?.publicModelInvestigation?.length} sources évaluées · non substituables)
            </summary>
            <ul className="mt-2 space-y-1.5 border-t border-black/[0.05] pt-2">
              {status?.publicModelInvestigation?.map((item) => (
                <li key={item.source} className="leading-snug">
                  <strong className="text-[#20252A]">{item.source}</strong> ({item.modelFamily}) :{' '}
                  {item.finding}
                </li>
              ))}
            </ul>
          </details>
        )}

        {lastProbe && (
          <div className="rounded-[10px] border border-black/[0.08] bg-[#F8F9F8] px-3 py-2 text-[11px] font-mono-tabular text-[#20252A]">
            Réponse POST /api/v1/prediction/eta →{' '}
            <strong>{lastProbe.source}</strong>
            {lastProbe.unavailableReason ? ` : ${lastProbe.unavailableReason}` : ''}
          </div>
        )}
      </div>
    </div>
  );
};
