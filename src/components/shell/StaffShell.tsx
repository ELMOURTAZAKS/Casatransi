import React from 'react';
import { motion } from 'motion/react';
import {
  BusFront,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  History,
  LayoutDashboard,
  RadioTower,
  RotateCcw,
  Route,
  ShieldCheck,
  Smartphone,
  TriangleAlert,
  Workflow,
} from 'lucide-react';
import { CasaTransitLogo } from '../../design-system/components/CasaTransitLogo';
import { CT_MOTION } from '../../design-system/tokens';
import { DEMO_SERVICE_DAY } from '../../data/demoFixtures';
import { formatSecondsToHMS } from '../../lib/timeFormat';
import { useTransitStore } from '../../store/useTransitStore';
import type { StaffRole, WorkspaceSection } from '../../types/transit';

interface NavGroup {
  groupLabel: string;
  items: {
    id: WorkspaceSection;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    badgeCount?: number;
  }[];
}

const ROLE_OPTIONS: { value: StaffRole; label: string }[] = [
  { value: 'dispatcher', label: 'Régulateur' },
  { value: 'planner', label: 'Planificateur' },
  { value: 'ops_manager', label: 'Resp. exploitation' },
  { value: 'admin', label: 'Administrateur' },
];

const RUN_CONTEXT_SECTIONS = new Set<WorkspaceSection>([
  'overview',
  'control',
  'incidents',
  'fleet',
  'replay',
  'performance',
]);

interface StaffShellProps {
  children: React.ReactNode;
}

export const StaffShell: React.FC<StaffShellProps> = ({ children }) => {
  const {
    activeSection,
    setActiveSection,
    railCollapsed,
    toggleRailCollapsed,
    rolePreview,
    setRolePreview,
    simClockSec,
    sessionActive,
    incidents,
    resetAllDemoData,
  } = useTransitStore();

  const openIncidentsCount = incidents.filter(
    (i) => i.status === 'open' || i.status === 'acknowledged'
  ).length;

  const navGroups: NavGroup[] = [
    {
      groupLabel: 'Exploitation',
      items: [
        { id: 'overview', label: "Vue d'ensemble", icon: LayoutDashboard },
        { id: 'control', label: 'Poste de contrôle', icon: RadioTower },
        {
          id: 'incidents',
          label: 'Incidents',
          icon: TriangleAlert,
          badgeCount: sessionActive ? openIncidentsCount : 0,
        },
      ],
    },
    {
      groupLabel: 'Planification & Modèles',
      items: [
        { id: 'network', label: 'Réseau GTFS', icon: Route },
        { id: 'fleet', label: 'Parc véhicules', icon: BusFront },
        { id: 'plans', label: 'Plans de service', icon: CalendarDays },
        { id: 'optimization', label: 'Optimisation', icon: Workflow },
        { id: 'simlab', label: 'Laboratoire sim.', icon: FlaskConical },
      ],
    },
    {
      groupLabel: 'Analyse & Gouvernance',
      items: [
        { id: 'replay', label: 'Historique & replay', icon: History },
        { id: 'performance', label: 'Performances', icon: ChartNoAxesCombined },
        { id: 'admin', label: 'Administration', icon: ShieldCheck },
      ],
    },
  ];

  const activeMeta = navGroups
    .flatMap((g) => g.items.map((item) => ({ ...item, group: g.groupLabel })))
    .find((i) => i.id === activeSection);

  const showRunContext = RUN_CONTEXT_SECTIONS.has(activeSection);

  return (
    <div className="flex h-screen w-screen overflow-hidden ct-canvas-backdrop text-[#20252A]">
      {/* Full-Height Grounded Charcoal Navigation Rail */}
      <motion.aside
        aria-label="Navigation principale"
        animate={{ width: railCollapsed ? 76 : 252 }}
        transition={{ duration: 0.22, ease: CT_MOTION.easeOutExpo }}
        className="hidden sm:flex flex-col h-full shrink-0 ct-glass-dark text-[#E6E9E7] z-30 select-none"
      >
        {/* Rail Header */}
        <div
          className={`h-14 flex items-center border-b border-white/[0.08] shrink-0 ${
            railCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {!railCollapsed ? (
            <CasaTransitLogo lightText />
          ) : (
            <button
              type="button"
              onClick={toggleRailCollapsed}
              aria-label="Déplier la barre latérale"
              title="Déplier le menu CasaTransit"
              className="focus-visible:outline-2 focus-visible:outline-[#F5C400] rounded-[10px]"
            >
              <CasaTransitLogo compact lightText />
            </button>
          )}

          {!railCollapsed && (
            <button
              type="button"
              onClick={toggleRailCollapsed}
              aria-label="Replier la barre latérale"
              title="Réduire en icônes"
              className="p-1.5 rounded-[10px] text-[#9EA7AC] hover:text-white hover:bg-white/[0.08] transition-colors focus-visible:outline-2 focus-visible:outline-[#F5C400]"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.85} />
            </button>
          )}
        </div>

        {/* Clean Unboxed Navigation List */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
          {navGroups.map((group) => (
            <div key={group.groupLabel}>
              {!railCollapsed && (
                <div className="px-3 pb-1.5 text-[11px] font-semibold text-[#8C979E] tracking-wide">
                  {group.groupLabel}
                </div>
              )}
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <li key={item.id} className="relative">
                      <button
                        type="button"
                        onClick={() => setActiveSection(item.id)}
                        title={item.label}
                        aria-label={item.label}
                        aria-current={active ? 'page' : undefined}
                        className={`relative w-full flex items-center rounded-[11px] text-[13px] font-medium transition-all duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#F5C400] ${
                          railCollapsed
                            ? 'justify-center h-10 px-0'
                            : 'gap-3 px-3 h-9.5'
                        } ${
                          active
                            ? 'bg-[#F5C400] text-[#1C2126] font-semibold shadow-sm'
                            : 'text-[#CFD5D8] hover:bg-white/[0.07] hover:text-white'
                        }`}
                      >
                        <Icon
                          className={`w-[18px] h-[18px] shrink-0 ${
                            active ? 'text-[#1C2126]' : 'text-[#9BA5AC]'
                          }`}
                          strokeWidth={1.85}
                        />
                        {!railCollapsed && (
                          <span className="flex-1 text-left truncate">{item.label}</span>
                        )}
                        {!railCollapsed &&
                          item.badgeCount !== undefined &&
                          item.badgeCount > 0 && (
                            <span
                              className={`font-mono-tabular text-[11px] px-1.5 py-0.5 rounded-[7px] leading-none ${
                                active
                                  ? 'bg-[#1C2126]/15 text-[#1C2126]'
                                  : 'bg-[#B52D3D] text-white'
                              }`}
                            >
                              {item.badgeCount}
                            </span>
                          )}
                        {railCollapsed &&
                          item.badgeCount !== undefined &&
                          item.badgeCount > 0 && (
                            <span className="absolute top-1 right-1.5 w-4 h-4 rounded-full bg-[#B52D3D] text-white font-mono-tabular text-[9px] font-bold flex items-center justify-center border border-[#1C2126]">
                              {item.badgeCount}
                            </span>
                          )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Quiet Academic Footer */}
        <div className="px-4 py-3.5 border-t border-white/[0.08] shrink-0">
          {!railCollapsed ? (
            <div className="text-[11px] leading-relaxed text-[#9BA5AC]">
              <div className="font-semibold text-[#F5C400]">Prototype académique</div>
              <div>Simulation · Hors autorité CasaBus</div>
            </div>
          ) : (
            <button
              type="button"
              onClick={toggleRailCollapsed}
              aria-label="Déplier la navigation"
              title="Déplier le menu avec libellés"
              className="w-full py-2 rounded-[10px] hover:bg-white/[0.08] flex justify-center text-[#F5C400]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </motion.aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Clean Full-Bleed Top Command Bar */}
        <header className="h-14 px-6 shrink-0 bg-white/80 backdrop-blur-md border-b border-black/[0.06] flex items-center justify-between gap-6 z-20">
          {/* Left: Clean Breadcrumbs & Quiet Live Run Metadata */}
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex items-center gap-2 text-[13px] whitespace-nowrap shrink-0">
              <span className="text-[#626D71]">{activeMeta?.group ?? 'CasaTransit'}</span>
              <span className="text-[#9BA298]" aria-hidden="true">/</span>
              <h1 className="font-semibold text-[#20252A]">{activeMeta?.label ?? 'Poste de contrôle'}</h1>
            </div>

            {showRunContext && (
              <div className="hidden lg:flex items-center gap-2 pl-4 border-l border-black/[0.08] text-[12px] text-[#626D71] whitespace-nowrap shrink-0">
                <span className="hidden 2xl:inline">{DEMO_SERVICE_DAY}</span>
                <span className="hidden 2xl:inline" aria-hidden="true">·</span>
                {sessionActive ? (
                  <>
                    <span className="font-mono-tabular text-[#20252A] font-semibold">
                      {formatSecondsToHMS(simClockSec)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#14765A] font-medium">Obs. &lt; 15 s</span>
                  </>
                ) : (
                  <span className="text-[#A85A16] font-medium">Session arrêtée</span>
                )}
              </div>
            )}
          </div>

          {/* Right: Role preview, Reset, Public passenger link */}
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden xl:inline text-[11px] font-medium text-[#626D71] pr-2 border-r border-black/[0.08] whitespace-nowrap">
              Prototype académique · Simulation
            </span>

            <label className="flex items-center gap-1.5 text-[12px] text-[#626D71]">
              <span className="hidden md:inline whitespace-nowrap">Rôle</span>
              <select
                aria-label="Aperçu rôle utilisateur"
                value={rolePreview}
                onChange={(e) => setRolePreview(e.target.value as StaffRole)}
                className="h-8 rounded-[10px] border border-black/[0.1] bg-white px-2.5 text-[12px] font-medium text-[#20252A] focus:outline-none focus:border-[#20252A]"
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={resetAllDemoData}
              title="Réinitialiser les modifications locales"
              aria-label="Réinitialiser les données démo"
              className="h-8 px-2.5 rounded-[10px] border border-black/[0.1] bg-white hover:bg-[#F2F4F1] text-[#626D71] hover:text-[#20252A] flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.85} />
              <span className="hidden md:inline">Réinitialiser</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('public')}
              className="h-8 px-3.5 rounded-[10px] bg-[#F5C400] hover:bg-[#E2B500] text-[#1C2126] flex items-center gap-1.5 text-[12px] font-semibold whitespace-nowrap transition-colors"
            >
              <Smartphone className="w-3.5 h-3.5" strokeWidth={1.85} />
              <span>Espace Voyageur</span>
            </button>
          </div>
        </header>

        {/* Active Workspace Viewport */}
        <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
          {children}
        </main>
      </div>
    </div>
  );
};
