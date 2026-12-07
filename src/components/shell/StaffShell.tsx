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
  Menu,
  RadioTower,
  Route,
  ShieldCheck,
  TriangleAlert,
  Waypoints,
  Workflow,
  X,
} from 'lucide-react';
import { CasaTransitLogo } from '../../design-system/components/CasaTransitLogo';
import { CT_MOTION } from '../../design-system/tokens';
import { transitApi } from '../../lib/api/transitApi';
import { useApiQuery } from '../../lib/query/useApiQuery';
import { formatSecondsToHMS } from '../../lib/timeFormat';
import { useTransitStore } from '../../store/useTransitStore';
import type { WorkspaceSection } from '../../types/transit';

interface NavGroup {
  groupLabel: string;
  items: {
    id: WorkspaceSection;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    badgeCount?: number;
  }[];
}

const CORE_OPS_SECTIONS = new Set<WorkspaceSection>([
  'overview',
  'lines',
  'control',
  'incidents',
]);

interface StaffShellProps {
  children: React.ReactNode;
}

export const StaffShell: React.FC<StaffShellProps> = ({ children }) => {
  const {
    activeSection,
    detailView,
    setActiveSection,
    setSelectedLineCode,
    railCollapsed,
    toggleRailCollapsed,
    mobileNavOpen,
    setMobileNavOpen,
    operatingDate,
    operatingClockSec,
    dataSourceMode,
  } = useTransitStore();

  const incidentsSummaryQuery = useApiQuery(
    'incidents:summary',
    (signal) => transitApi.getIncidentsSummary(signal),
    { staleTimeMs: 15_000 }
  );

  const openIncidentsCount = incidentsSummaryQuery.data?.activeTotal ?? 0;

  const navGroups: NavGroup[] = [
    {
      groupLabel: 'Exploitation',
      items: [
        { id: 'overview', label: "Vue d'ensemble", icon: LayoutDashboard },
        { id: 'lines', label: 'Lignes & Détails', icon: Waypoints },
        { id: 'control', label: 'Poste de contrôle', icon: RadioTower },
        {
          id: 'incidents',
          label: 'Incidents',
          icon: TriangleAlert,
          badgeCount: openIncidentsCount,
        },
      ],
    },
    {
      groupLabel: 'Planification & Modèles',
      items: [
        { id: 'network', label: 'Réseau', icon: Route },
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
        { id: 'admin', label: 'Sources & diagnostics', icon: ShieldCheck },
      ],
    },
  ];

  const activeMeta = navGroups
    .flatMap((g) => g.items.map((item) => ({ ...item, group: g.groupLabel })))
    .find((i) => i.id === activeSection);

  const pageTitle =
    detailView?.kind === 'trip'
      ? `Course ${detailView.id}`
      : detailView?.kind === 'vehicle'
        ? `Véhicule ${detailView.id}`
        : activeMeta?.label ?? 'Exploitation';

  const groupTitle = detailView ? 'Détail course / véhicule' : activeMeta?.group ?? 'CasaTransit';

  const renderNavItems = (collapsed: boolean) =>
    navGroups.map((group) => (
      <div key={group.groupLabel}>
        {!collapsed && (
          <div className="px-3 pb-1.5 text-[11px] font-semibold text-[#8C979E] tracking-wide">
            {group.groupLabel}
          </div>
        )}
        <ul className="space-y-1">
          {group.items.map((item) => {
            const Icon = item.icon;
            const active = !detailView && activeSection === item.id;
            return (
              <li key={item.id} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    if (item.id === 'lines') {
                      setSelectedLineCode(null);
                    }
                    setActiveSection(item.id);
                  }}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  className={`relative w-full flex items-center rounded-[11px] text-[13px] font-medium transition-all duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#F5C400] ${
                    collapsed ? 'justify-center h-10 px-0' : 'gap-3 px-3 h-9.5'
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
                  {!collapsed && (
                    <span className="flex-1 text-left truncate">{item.label}</span>
                  )}
                  {!collapsed &&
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
                  {collapsed &&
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
    ));

  return (
    <div className="flex h-screen w-screen overflow-hidden ct-canvas-backdrop text-[#20252A]">
      {/* Desktop Grounded Charcoal Navigation Rail */}
      <motion.aside
        aria-label="Navigation principale"
        animate={{ width: railCollapsed ? 76 : 248 }}
        transition={{ duration: 0.22, ease: CT_MOTION.easeOutExpo }}
        className="hidden sm:flex flex-col h-full shrink-0 ct-glass-dark text-[#E6E9E7] z-30 select-none"
      >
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

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
          {renderNavItems(railCollapsed)}
        </nav>

        <div className="px-4 py-3 border-t border-white/[0.08] shrink-0">
          {!railCollapsed ? (
            <div className="text-[11px] leading-relaxed text-[#9BA5AC]">
              <div className="font-semibold text-[#F5C400]">Réseau Casablanca</div>
              <div>Horaires GTFS · Hors télémétrie</div>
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

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 sm:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navigation"
        >
          <button
            type="button"
            aria-label="Fermer le menu"
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 bg-black/45"
          />
          <aside className="relative w-72 max-w-[85vw] h-full ct-glass-dark text-[#E6E9E7] flex flex-col z-10">
            <div className="h-14 px-4 flex items-center justify-between border-b border-white/[0.08]">
              <CasaTransitLogo lightText />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Fermer la navigation"
                className="p-2 rounded-[10px] text-[#CFD5D8] hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
              {renderNavItems(false)}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-14 px-4 sm:px-6 shrink-0 bg-white/85 backdrop-blur-md border-b border-black/[0.06] flex items-center justify-between gap-4 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Ouvrir le menu de navigation"
              className="sm:hidden h-9 w-9 rounded-[10px] border border-[#DDE1DE] bg-white flex items-center justify-center text-[#20252A] shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 text-[13px] whitespace-nowrap min-w-0">
              <span className="hidden md:inline text-[#626D71]">{groupTitle}</span>
              <span className="hidden md:inline text-[#9BA298]" aria-hidden="true">/</span>
              <h1 className="font-semibold text-[#20252A] truncate">{pageTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 text-[12px] text-[#626D71] whitespace-nowrap shrink-0">
            {(CORE_OPS_SECTIONS.has(activeSection) || detailView !== null) && (
              <>
                <span className="hidden md:inline font-mono-tabular text-[#20252A] font-medium">
                  {operatingDate}
                </span>
                <span className="hidden md:inline" aria-hidden="true">·</span>
                <span className="font-mono-tabular text-[#20252A] font-semibold">
                  {formatSecondsToHMS(operatingClockSec)}
                </span>
                <span className="hidden lg:inline" aria-hidden="true">·</span>
                <span
                  className={`hidden lg:inline font-medium ${
                    dataSourceMode === 'live_avl' ? 'text-[#A85A16]' : 'text-[#286395]'
                  }`}
                >
                  {dataSourceMode === 'live_avl'
                    ? 'Télémétrie temps réel : indisponible'
                    : 'Horaires théoriques GTFS'}
                </span>
              </>
            )}
          </div>
        </header>

        <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
          {children}
        </main>
      </div>
    </div>
  );
};
