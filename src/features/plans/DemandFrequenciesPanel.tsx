import React from 'react';
import { RouteTag } from '../../design-system/components/RouteTag';
import { SourceTag } from '../../design-system/components/StatusBadge';
import type { RouteCode, RouteLine, ServicePlan, Stop } from '../../types/transit';

interface DemandFrequenciesPanelProps {
  mode: 'demand' | 'frequencies';
  plan: ServicePlan;
  lines: RouteLine[];
  stops: Stop[];
  isDraft: boolean;
  onUpdateHeadway: (lineCode: RouteCode, min: number) => void;
}

export const DemandFrequenciesPanel: React.FC<DemandFrequenciesPanelProps> = ({
  mode,
  plan,
  lines,
  stops,
  isDraft,
  onUpdateHeadway,
}) => {
  if (mode === 'demand') {
    const topStops = [...stops].sort((a, b) => b.demandScore - a.demandScore).slice(0, 10);
    return (
      <div className="flex-1 overflow-auto p-5">
        <div className="max-w-5xl ct-glass rounded-[18px] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-[#20252A]">
                Demande estimée vs couverture par arrêt (Pointe matinale 07:30–09:00)
              </h2>
              <p className="text-[12px] text-[#626D71] mt-0.5">
                Données illustratives calibrées sur les corridors prioritaires (Hay Hassani, Casa-Voyageurs, Maârif).
              </p>
            </div>
            <SourceTag source={plan.status === 'draft' ? 'candidate_plan' : 'scheduled'} />
          </div>

          <div className="border border-[#DDE1DE] bg-white/85 rounded-[14px] overflow-hidden">
            <table className="w-full text-left border-collapse text-[12px]">
              <thead className="bg-[#F6F7F5] border-b border-[#DDE1DE] text-[#626D71]">
                <tr>
                  <th className="py-2.5 px-3">Arrêt</th>
                  <th className="py-2.5 px-3">Secteur</th>
                  <th className="py-2.5 px-3 text-right">Indice charge démo</th>
                  <th className="py-2.5 px-3 w-56">Couverture horaire</th>
                  <th className="py-2.5 px-3 text-right">Statut capacité</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF0ED]">
                {topStops.map((st) => {
                  const pct = st.demandScore;
                  const tense = pct >= 90;
                  return (
                    <tr key={st.id} className="h-10 hover:bg-[#F6F7F5]">
                      <td className="px-3 font-medium text-[#20252A]">
                        {st.nameFr}{' '}
                        <span className="font-mono-tabular text-[11px] text-[#626D71]">
                          ({st.code})
                        </span>
                      </td>
                      <td className="px-3 text-[#626D71]">{st.zone}</td>
                      <td className="px-3 text-right font-mono-tabular font-semibold text-[#20252A]">
                        {pct} / 100
                      </td>
                      <td className="px-3">
                        <div className="h-2 rounded-full bg-[#EEF0ED] overflow-hidden">
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full rounded-full ${
                              tense ? 'bg-[#B52D3D]' : pct >= 80 ? 'bg-[#A85A16]' : 'bg-[#14765A]'
                            }`}
                          />
                        </div>
                      </td>
                      <td
                        className={`px-3 text-right font-medium ${
                          tense ? 'text-[#B52D3D]' : 'text-[#14765A]'
                        }`}
                      >
                        {tense ? 'Tension pointe' : 'Couvert'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto p-5">
      <div className="max-w-4xl ct-glass rounded-[18px] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-[#20252A]">
              Paramètres de fréquences cibles & besoin théorique en parc
            </h2>
            <p className="text-[12px] text-[#626D71] mt-0.5">
              Ajustez les intervalles cibles sur un brouillon pour estimer les départs/heure et le parc requis.
            </p>
          </div>
          <SourceTag source={isDraft ? 'candidate_plan' : 'scheduled'} />
        </div>

        <div className="border border-[#DDE1DE] bg-white/85 rounded-[14px] overflow-hidden">
          <table className="w-full text-left border-collapse text-[12px]">
            <thead className="bg-[#F6F7F5] border-b border-[#DDE1DE] text-[#626D71]">
              <tr>
                <th className="py-2.5 px-3">Ligne</th>
                <th className="py-2.5 px-3">Corridor</th>
                <th className="py-2.5 px-3 text-right">Temps cycle est.</th>
                <th className="py-2.5 px-3 text-right">Intervalle cible (min)</th>
                <th className="py-2.5 px-3 text-right">Départs / h / sens</th>
                <th className="py-2.5 px-3 text-right">Parc théorique (PVR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF0ED]">
              {lines.map((line) => {
                const targetMin = plan.headwayTargetsMin[line.code] ?? 10;
                const cycleMin = line.code === 'L082' ? 48 : 72;
                const depPerHr = (60 / targetMin).toFixed(1);
                const pvr = Math.ceil(cycleMin / targetMin);
                return (
                  <tr key={line.code} className="h-11">
                    <td className="px-3">
                      <RouteTag lineCode={line.code} />
                    </td>
                    <td className="px-3 font-medium text-[#20252A]">{line.corridorFr}</td>
                    <td className="px-3 text-right font-mono-tabular text-[#626D71]">
                      {cycleMin} min
                    </td>
                    <td className="px-3 text-right">
                      <input
                        type="number"
                        min={5}
                        max={20}
                        disabled={!isDraft}
                        aria-label={`Intervalle cible ${line.code} en minutes`}
                        value={targetMin}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (v >= 5 && v <= 20) onUpdateHeadway(line.code, v);
                        }}
                        className="w-16 h-8 px-2 text-right font-mono-tabular rounded-[8px] border border-[#DDE1DE] bg-white disabled:opacity-60"
                      />
                    </td>
                    <td className="px-3 text-right font-mono-tabular text-[#20252A]">
                      {depPerHr}
                    </td>
                    <td className="px-3 text-right font-mono-tabular font-semibold text-[#20252A]">
                      {pvr} véhicules
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
