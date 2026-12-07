import React, { useMemo, useState } from 'react';
import { Archive, CheckCircle2, FileCode2, Info, X } from 'lucide-react';
import { evaluateNetworkGtfsReport } from '../../lib/scheduleValidation';
import type { RoutePattern } from '../../types/transit';

interface GtfsImportModalProps {
  patterns: RoutePattern[];
  onClose: () => void;
}

export const GtfsImportModal: React.FC<GtfsImportModalProps> = ({ patterns, onClose }) => {
  const [activeReport, setActiveReport] = useState<'gtfs' | 'sim'>('gtfs');
  const report = useMemo(() => evaluateNetworkGtfsReport(patterns), [patterns]);

  const items = activeReport === 'gtfs' ? report.gtfsStandard : report.simulationFeasibility;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Aperçu import GTFS et validation réseau"
      className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl ct-glass rounded-[20px] shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DDE1DE]/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileCode2 className="w-4 h-4 text-[#20252A]" />
            <h2 className="text-[15px] font-semibold text-[#20252A]">
              Aperçu import GTFS — Rapports séparés
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre d'import GTFS"
            className="p-1.5 rounded-[9px] hover:bg-[#EEF0ED] text-[#626D71]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-[#DDE1DE]/80 bg-white/55 flex items-center gap-2">
          <div className="inline-flex rounded-[11px] bg-[#EEF0ED] p-1 gap-1">
            <button
              type="button"
              onClick={() => setActiveReport('gtfs')}
              className={`px-3 py-1.5 rounded-[8px] text-[12px] font-medium transition-all ${
                activeReport === 'gtfs'
                  ? 'bg-white text-[#20252A] font-semibold shadow-2xs'
                  : 'text-[#626D71] hover:text-[#20252A]'
              }`}
            >
              1. Validation standard GTFS ({report.gtfsStandard.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveReport('sim')}
              className={`px-3 py-1.5 rounded-[8px] text-[12px] font-medium transition-all ${
                activeReport === 'sim'
                  ? 'bg-white text-[#20252A] font-semibold shadow-2xs'
                  : 'text-[#626D71] hover:text-[#20252A]'
              }`}
            >
              2. Faisabilité simulation SUMO ({report.simulationFeasibility.length})
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-3">
          <div className="rounded-[12px] border border-[#DDE1DE] bg-white/75 p-3.5 text-[12px] text-[#626D71]">
            {activeReport === 'gtfs' ? (
              <span>
                Vérifie la conformité structurelle GTFS (<code>stops.txt</code>,{' '}
                <code>trips.txt</code>, <code>stop_times.txt</code>). Les parcours archivés non
                desservis (<code>L139_dir0_p5</code>, <code>L139_dir1_p6</code>) restent valides en
                GTFS standard.
              </span>
            ) : (
              <span>
                Évalue la disponibilité des arrêts et parcours pour une exportation vers le graphe
                SUMO. Aucun calage voirie (snap-to-road) ni calcul d’isochrone n’est simulé sans
                données routières réelles.
              </span>
            )}
          </div>

          <div className="divide-y divide-[#EEF0ED] border border-[#DDE1DE] bg-white/85 rounded-[14px] overflow-hidden">
            {items.map((item) => (
              <div key={item.id} className="px-3.5 py-2.5 flex items-start gap-2.5 text-[12px]">
                {item.severity === 'warning' ? (
                  <Archive className="w-4 h-4 text-[#A85A16] shrink-0 mt-0.5" />
                ) : item.severity === 'info' ? (
                  <CheckCircle2 className="w-4 h-4 text-[#14765A] shrink-0 mt-0.5" />
                ) : (
                  <Info className="w-4 h-4 text-[#B52D3D] shrink-0 mt-0.5" />
                )}
                <div className="text-[#20252A]">{item.message}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-[#DDE1DE]/80 bg-white/60 flex items-center justify-between text-[12px]">
          <span className="text-[#626D71]">Aperçu local uniquement · Aucune écriture GTFS externe</span>
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded-[10px] bg-[#1C2126] text-white font-medium hover:bg-[#2B3238]"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
