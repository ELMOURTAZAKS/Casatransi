import React, { useMemo, useState } from 'react';
import { transitMockAdapter } from '../../data/mockAdapter';
import { PageHeader } from '../../design-system/components/PageHeader';
import { RouteTag } from '../../design-system/components/RouteTag';
import { SourceTag } from '../../design-system/components/StatusBadge';
import { getRouteColor } from '../../design-system/tokens';

export const PerformanceView: React.FC = () => {
  const [sourceMode, setSourceMode] = useState<'demo' | 'archive72d'>('archive72d');
  const [lineFilter, setLineFilter] = useState<'ALL' | 'L033' | 'L082' | 'L139'>('ALL');
  const [timeWindow, setTimeWindow] = useState<'07:30-09:00' | '17:00-19:00'>('07:30-09:00');

  const archive72d = useMemo(() => transitMockAdapter.getArchived72D(), []);

  const headwayBreakdown = [
    { line: 'L033', onTime: 72, tol: 16, bunching: 7, gap: 5, n: 184 },
    { line: 'L082', onTime: 78, tol: 14, bunching: 4, gap: 4, n: 152 },
    { line: 'L139', onTime: sourceMode === 'archive72d' ? 61 : 54, tol: 19, bunching: 12, gap: 8, n: 246 },
  ].filter((r) => lineFilter === 'ALL' || r.line === lineFilter);

  const segments = [
    { name: 'Hay Hassani → Oulfa', line: 'L139', runMin: 6.2, dwellSec: 22, n: 64 },
    { name: 'Oulfa → Maârif Twin Center', line: 'L139', runMin: 11.4, dwellSec: 38, n: 64 },
    { name: 'Maârif → Derb Sultan', line: 'L139', runMin: 7.8, dwellSec: 31, n: 64 },
    { name: 'Aïn Sebaâ → Casa-Voyageurs', line: 'L033', runMin: 14.5, dwellSec: 26, n: 48 },
    { name: 'Anfaplace → Bd d’Anfa', line: 'L082', runMin: 5.1, dwellSec: 18, n: 42 },
  ].filter((s) => lineFilter === 'ALL' || s.line === lineFilter);

  const heatmapStops = [
    { stop: 'Hay Hassani', vals: [68, 88, 96, 84, 72] },
    { stop: 'Oulfa', vals: [62, 82, 91, 79, 64] },
    { stop: 'Maârif Twin', vals: [58, 86, 95, 88, 70] },
    { stop: 'Casa-Voyageurs', vals: [52, 74, 83, 76, 61] },
  ];
  const slots = ['07:30', '07:50', '08:10', '08:30', '08:50'];

  const etaMetrics = [
    { model: 'XGBoost Prochain Arrêt (v1.4)', maeSec: 38.4, rmseSec: 52.1, coveragePct: 91.2, n: 1420 },
    { model: 'XGBoost Terminus (v1.2)', maeSec: 74.0, rmseSec: 98.5, coveragePct: 88.5, n: 412 },
  ];

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
      <PageHeader
        title="Performances & Fiabilité réseau"
        subtitle="Analyse des intervalles aux arrêts, précision ETA XGBoost et bilan d’achèvement Archive SUMO 72D."
        meta={
          <>
            <SourceTag source={sourceMode === 'archive72d' ? 'archive_72d' : 'observed_sim'} />
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{timeWindow}</span>
          </>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <div className="flex items-center gap-1 bg-black/[0.045] p-1 rounded-[10px]">
              <button
                type="button"
                onClick={() => setSourceMode('archive72d')}
                className={`px-3 py-1 rounded-[7px] font-medium transition-all ${
                  sourceMode === 'archive72d'
                    ? 'bg-white text-[#20252A] font-semibold shadow-2xs'
                    : 'text-[#626D71]'
                }`}
              >
                Archive SUMO 72D
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('demo')}
                className={`px-3 py-1 rounded-[7px] font-medium transition-all ${
                  sourceMode === 'demo'
                    ? 'bg-white text-[#20252A] font-semibold shadow-2xs'
                    : 'text-[#626D71]'
                }`}
              >
                Jeu démo
              </button>
            </div>

            <select
              aria-label="Filtrer par ligne"
              value={lineFilter}
              onChange={(e) => setLineFilter(e.target.value as typeof lineFilter)}
              className="h-9 rounded-[10px] border border-black/[0.1] bg-white px-2.5 font-medium"
            >
              <option value="ALL">Toutes les lignes</option>
              <option value="L033">L033</option>
              <option value="L082">L082</option>
              <option value="L139">L139</option>
            </select>

            <select
              aria-label="Filtrer par plage horaire"
              value={timeWindow}
              onChange={(e) => setTimeWindow(e.target.value as typeof timeWindow)}
              className="h-9 rounded-[10px] border border-black/[0.1] bg-white px-2.5 font-mono-tabular"
            >
              <option value="07:30-09:00">Pointe matin (07:30–09:00)</option>
              <option value="17:00-19:00">Pointe soir (17:00–19:00)</option>
            </select>
          </div>
        }
      />

      <div className="w-full max-w-[1360px] mx-auto p-6 space-y-6">
        {/* Row 1 */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-6 ct-glass rounded-[16px] p-5 space-y-3.5">
            <div>
              <h3 className="text-[14px] font-semibold text-[#20252A]">
                Fiabilité des intervalles aux arrêts
              </h3>
              <p className="text-[11px] text-[#626D71]">
                % passages observés · Seuil nominal : ±25 % de l’intervalle cible · {timeWindow}
              </p>
            </div>

            <div className="space-y-3 pt-1">
              {headwayBreakdown.map((row) => (
                <div key={row.line} className="space-y-1 text-[12px]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <RouteTag lineCode={row.line} size="sm" />
                      <span className="font-mono-tabular text-[#626D71]">n = {row.n} passages</span>
                    </div>
                    <span className="font-mono-tabular font-semibold text-[#14765A]">
                      {row.onTime} % régulier
                    </span>
                  </div>
                  <div className="h-5 rounded-full overflow-hidden flex text-[10px] font-mono-tabular text-white">
                    <div style={{ width: `${row.onTime}%` }} className="bg-[#14765A] flex items-center justify-center">
                      {row.onTime}%
                    </div>
                    <div style={{ width: `${row.tol}%` }} className="bg-[#286395] flex items-center justify-center">
                      {row.tol}%
                    </div>
                    <div style={{ width: `${row.bunching}%` }} className="bg-[#A85A16] flex items-center justify-center">
                      {row.bunching}%
                    </div>
                    <div style={{ width: `${row.gap}%` }} className="bg-[#B52D3D] flex items-center justify-center">
                      {row.gap}%
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-4 text-[11px] text-[#626D71] pt-1">
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-[#14765A] rounded-full" />Régulier</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-[#286395] rounded-full" />Tolérance</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-[#A85A16] rounded-full" />Regroupement</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-[#B52D3D] rounded-full" />Écart critique</span>
            </div>
          </div>

          {/* ETA Accuracy AND Coverage */}
          <div className="xl:col-span-6 ct-glass rounded-[16px] overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-black/[0.06]">
              <h3 className="text-[14px] font-semibold text-[#20252A]">
                Précision ETA (XGBoost consultatif) & Taux de couverture
              </h3>
              <p className="text-[11px] text-[#626D71] mt-0.5">
                Secondes (MAE / RMSE) et % de requêtes servies · Source : évaluation hors ligne + démo
              </p>
            </div>
            <table className="w-full text-left border-collapse text-[12px]">
              <thead className="bg-black/[0.02] border-b border-black/[0.06] text-[#626D71] text-[11px]">
                <tr>
                  <th className="py-2.5 px-5 font-medium">Modèle</th>
                  <th className="py-2.5 px-2.5 text-right font-medium">MAE (s)</th>
                  <th className="py-2.5 px-2.5 text-right font-medium">RMSE (s)</th>
                  <th className="py-2.5 px-2.5 text-right font-medium">Couverture</th>
                  <th className="py-2.5 px-2.5 text-right font-medium">Indisp.</th>
                  <th className="py-2.5 px-5 text-right font-medium">Échantillon</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05]">
                {etaMetrics.map((m) => (
                  <tr key={m.model} className="h-11">
                    <td className="px-5 font-medium text-[#20252A]">{m.model}</td>
                    <td className="px-2.5 text-right font-mono-tabular">{m.maeSec.toFixed(1)} s</td>
                    <td className="px-2.5 text-right font-mono-tabular text-[#626D71]">{m.rmseSec.toFixed(1)} s</td>
                    <td className="px-2.5 text-right font-mono-tabular font-semibold text-[#14765A]">
                      {m.coveragePct.toFixed(1)} %
                    </td>
                    <td className="px-2.5 text-right font-mono-tabular text-[#A85A16]">
                      {(100 - m.coveragePct).toFixed(1)} %
                    </td>
                    <td className="px-5 text-right font-mono-tabular text-[#626D71]">n = {m.n}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-5 py-3.5 mt-auto border-t border-black/[0.06] bg-black/[0.015] text-[11px] text-[#626D71]">
              Note : lorsque le capteur dépasse 90 s d’ancienneté, la couverture bascule en{' '}
              <em>Indisponible</em> sans interrompre le suivi de position.
            </p>
          </div>
        </div>

        {/* Row 2 */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-6 ct-glass rounded-[16px] p-5 space-y-3.5">
            <div>
              <h3 className="text-[14px] font-semibold text-[#20252A]">
                Temps de parcours & temps d’arrêt (dwell) par tronçon
              </h3>
              <p className="text-[11px] text-[#626D71]">
                Minutes (parcours médian) et secondes (dwell) · {sourceMode === 'archive72d' ? 'Archive 72D' : 'Démo'}
              </p>
            </div>
            <div className="space-y-3">
              {segments.map((seg) => (
                <div key={seg.name} className="text-[12px] space-y-1">
                  <div className="flex justify-between">
                    <span className="font-medium text-[#20252A]">{seg.name}</span>
                    <span className="font-mono-tabular text-[#626D71]">
                      {seg.runMin} min · dwell {seg.dwellSec} s (n={seg.n})
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/[0.07] overflow-hidden">
                    <div
                      style={{
                        width: `${Math.min(100, (seg.runMin / 16) * 100)}%`,
                        backgroundColor: getRouteColor(seg.line),
                      }}
                      className="h-full rounded-full"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Occupancy Heatmap */}
          <div className="xl:col-span-6 ct-glass rounded-[16px] p-5 space-y-3.5">
            <div>
              <h3 className="text-[14px] font-semibold text-[#20252A]">
                Carte thermique d’occupation · L139_dir1_p7
              </h3>
              <p className="text-[11px] text-[#626D71]">
                % de capacité nominale (n = 5 648 passagers en archive 72D)
              </p>
            </div>
            <div className="grid grid-cols-6 gap-1.5 text-center text-[11px]">
              <div className="py-1 text-left font-medium text-[#626D71]">Arrêt</div>
              {slots.map((sl) => (
                <div key={sl} className="py-1 font-mono-tabular font-medium text-[#626D71]">
                  {sl}
                </div>
              ))}
              {heatmapStops.map((row) => (
                <React.Fragment key={row.stop}>
                  <div className="py-2 pr-2 text-left font-medium text-[#20252A] truncate">
                    {row.stop}
                  </div>
                  {row.vals.map((val, i) => (
                    <div
                      key={i}
                      style={{
                        backgroundColor:
                          val >= 90 ? '#B52D3D' : val >= 80 ? '#A85A16' : val >= 70 ? '#F5C400' : '#E7F4EF',
                        color: val >= 80 ? '#FFFFFF' : '#20252A',
                      }}
                      className="py-2 rounded-[8px] font-mono-tabular font-semibold"
                    >
                      {val}%
                    </div>
                  ))}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>

        {/* Row 3 */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-6 ct-glass rounded-[16px] overflow-hidden">
            <div className="px-5 py-4 border-b border-black/[0.06]">
              <h3 className="text-[14px] font-semibold text-[#20252A]">
                Classement demande non satisfaite (Archive SUMO 72D)
              </h3>
              <p className="text-[11px] text-[#626D71] mt-0.5">
                3 graines (52011/52012/52013), 10 800 s · 29 334 passagers générés
              </p>
            </div>
            <table className="w-full text-left border-collapse text-[12px]">
              <thead className="bg-black/[0.02] border-b border-black/[0.06] text-[#626D71] text-[11px]">
                <tr>
                  <th className="py-2.5 px-5 font-medium">Parcours</th>
                  <th className="py-2.5 px-3 text-right font-medium">Passagers</th>
                  <th className="py-2.5 px-3 text-right font-medium">Non term. (52 bus)</th>
                  <th className="py-2.5 px-5 text-right font-medium">Non term. (54 bus)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05]">
                <tr className="h-11 bg-[#FFFDF5]">
                  <td className="px-5 font-mono-tabular font-semibold text-[#20252A]">L139_dir1_p7</td>
                  <td className="px-3 text-right font-mono-tabular">5 648</td>
                  <td className="px-3 text-right font-mono-tabular text-[#B52D3D] font-semibold">972</td>
                  <td className="px-5 text-right font-mono-tabular text-[#14765A] font-semibold">129</td>
                </tr>
                <tr className="h-11">
                  <td className="px-5 font-mono-tabular text-[#20252A]">Autres parcours (agrégat 72D)</td>
                  <td className="px-3 text-right font-mono-tabular">23 686</td>
                  <td className="px-3 text-right font-mono-tabular">763</td>
                  <td className="px-5 text-right font-mono-tabular">763</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="xl:col-span-6 ct-glass rounded-[16px] overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-black/[0.06]">
              <h3 className="text-[14px] font-semibold text-[#20252A]">
                Gains temps d’attente et temps total (macro-moyenne 72D)
              </h3>
              <p className="text-[11px] text-[#626D71] mt-0.5">
                Comparaison à ressources inégales (+2 bus : 52 → 54) · Source : Archive SUMO 72D
              </p>
            </div>
            <div className="grid grid-cols-2 divide-x divide-black/[0.06] text-[12px]">
              <div className="p-5">
                <div className="text-[#626D71] text-[11px]">Réduction attente cumulée</div>
                <div className="font-mono-tabular text-[20px] font-semibold text-[#14765A] mt-1">
                  −{archive72d.meanAccruedWaitReductionSec} s
                </div>
                <div className="text-[11px] text-[#626D71] mt-0.5">
                  ~{archive72d.meanAccruedWaitReductionMin} min / passager
                </div>
              </div>
              <div className="p-5">
                <div className="text-[#626D71] text-[11px]">Réduction temps total cumulé</div>
                <div className="font-mono-tabular text-[20px] font-semibold text-[#14765A] mt-1">
                  −{archive72d.meanTotalTimeReductionSec} s
                </div>
                <div className="text-[11px] text-[#626D71] mt-0.5">
                  ~{archive72d.meanTotalTimeReductionMin} min / passager
                </div>
              </div>
            </div>
            <div className="px-5 py-3.5 mt-auto border-t border-black/[0.06] bg-black/[0.015] text-[11px] text-[#626D71]">
              Taux d’achèvement : <strong className="font-mono-tabular text-[#20252A]">94,08 % → 96,96 %</strong> (27 599 → 28 442 trajets terminés, +843).
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
