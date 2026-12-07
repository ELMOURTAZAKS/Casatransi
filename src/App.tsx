import { useEffect } from 'react';
import { StaffShell } from './components/shell/StaffShell';
import { AdminView } from './features/admin/AdminView';
import { ControlCenterView } from './features/control/ControlCenterView';
import { FleetView } from './features/fleet/FleetView';
import { IncidentsView } from './features/incidents/IncidentsView';
import { LinesExplorerView } from './features/lines/LinesExplorerView';
import { NetworkEditorView } from './features/network/NetworkEditorView';
import { OptimizationView } from './features/optimization/OptimizationView';
import { OverviewView } from './features/overview/OverviewView';
import { PerformanceView } from './features/performance/PerformanceView';
import { ServicePlansView } from './features/plans/ServicePlansView';
import { ReplayView } from './features/replay/ReplayView';
import { SimLabView } from './features/simlab/SimLabView';
import { useTransitStore } from './store/useTransitStore';
import type { RouteCode } from './types/transit';

function parseLinesPath(pathname: string): { isLines: boolean; lineCode: RouteCode | null } {
  const clean = pathname.replace(/\/+$/, '');
  if (clean === '/lines') {
    return { isLines: true, lineCode: null };
  }
  const match = /^\/lines\/([A-Za-z0-9_-]+)$/.exec(clean);
  if (match) {
    return {
      isLines: true,
      lineCode: match[1].toUpperCase(),
    };
  }
  return { isLines: false, lineCode: null };
}

export default function App() {
  const {
    activeSection,
    selectedLineCode,
    setActiveSection,
    setSelectedLineCode,
    sessionActive,
    simPlaying,
    tickSimClock,
  } = useTransitStore();

  // Read initial /lines or /lines/:id path and listen for browser Back/Forward
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const applyLocation = () => {
      const parsed = parseLinesPath(window.location.pathname);
      if (parsed.isLines) {
        setActiveSection('lines');
        setSelectedLineCode(parsed.lineCode);
      }
    };
    applyLocation();
    window.addEventListener('popstate', applyLocation);
    return () => window.removeEventListener('popstate', applyLocation);
  }, [setActiveSection, setSelectedLineCode]);

  // Keep URL synchronized with /lines and /lines/:id without disturbing non-lines sections
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
    if (activeSection === 'lines') {
      const targetPath = selectedLineCode ? `/lines/${selectedLineCode}` : '/lines';
      if (currentPath !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    } else if (currentPath.startsWith('/lines')) {
      window.history.pushState({}, '', '/');
    }
  }, [activeSection, selectedLineCode]);

  // Simulation clock ticker when active & playing
  useEffect(() => {
    if (!sessionActive || !simPlaying) return;
    const interval = window.setInterval(() => {
      tickSimClock(3);
    }, 1500);
    return () => window.clearInterval(interval);
  }, [sessionActive, simPlaying, tickSimClock]);

  return (
    <StaffShell>
      {activeSection === 'overview' && <OverviewView />}
      {activeSection === 'lines' && <LinesExplorerView />}
      {activeSection === 'control' && <ControlCenterView />}
      {activeSection === 'incidents' && <IncidentsView />}
      {activeSection === 'network' && <NetworkEditorView />}
      {activeSection === 'fleet' && <FleetView />}
      {activeSection === 'plans' && <ServicePlansView />}
      {activeSection === 'optimization' && <OptimizationView />}
      {activeSection === 'simlab' && <SimLabView />}
      {activeSection === 'replay' && <ReplayView />}
      {activeSection === 'performance' && <PerformanceView />}
      {activeSection === 'admin' && <AdminView />}
    </StaffShell>
  );
}
