import { useEffect, useRef } from 'react';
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
import { TripVehicleDetailView } from './features/vehicles/TripVehicleDetailView';
import { parseAppPath, serializeAppPath } from './lib/routing/appRoutes';
import { useTransitStore } from './store/useTransitStore';

export default function App() {
  const {
    activeSection,
    detailView,
    selectedLineCode,
    selectedIncidentId,
    setActiveSection,
    setSelectedLineCode,
    setSelectedIncidentId,
    openTripDetail,
    openVehicleDetail,
    closeDetailView,
    clockPlaying,
    clockSpeed,
    tickOperatingClock,
    sessionActive,
    simPlaying,
    tickSimClock,
  } = useTransitStore();

  const initializedRef = useRef(false);

  // Sync URL -> Store on initial load & browser Back/Forward
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const applyLocation = () => {
      const parsed = parseAppPath(window.location.pathname);
      if (!parsed) return;
      if (parsed.detailView?.kind === 'trip') {
        openTripDetail(parsed.detailView.id);
        return;
      }
      if (parsed.detailView?.kind === 'vehicle') {
        openVehicleDetail(parsed.detailView.id);
        return;
      }
      closeDetailView();
      setActiveSection(parsed.section);
      if (parsed.section === 'lines') {
        setSelectedLineCode(parsed.lineCode);
      }
      if (parsed.section === 'incidents') {
        setSelectedIncidentId(parsed.incidentId);
      }
    };

    applyLocation();
    initializedRef.current = true;
    window.addEventListener('popstate', applyLocation);
    return () => window.removeEventListener('popstate', applyLocation);
  }, [
    setActiveSection,
    setSelectedLineCode,
    setSelectedIncidentId,
    openTripDetail,
    openVehicleDetail,
    closeDetailView,
  ]);

  // Sync Store -> URL cleanly without losing history
  useEffect(() => {
    if (typeof window === 'undefined' || !initializedRef.current) return;
    const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
    const targetPath = serializeAppPath({
      activeSection,
      selectedLineCode,
      selectedIncidentId,
      detailView,
    });
    if (currentPath !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  }, [activeSection, selectedLineCode, selectedIncidentId, detailView]);

  // Shared operational clock ticker (respects prefers-reduced-motion)
  useEffect(() => {
    if (!clockPlaying) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const interval = window.setInterval(() => {
      tickOperatingClock(clockSpeed);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [clockPlaying, clockSpeed, tickOperatingClock]);

  // Legacy ticker for secondary SimLab/Replay tabs when clockPlaying is off
  useEffect(() => {
    if (!sessionActive || !simPlaying || clockPlaying) return;
    const interval = window.setInterval(() => {
      tickSimClock(3);
    }, 1500);
    return () => window.clearInterval(interval);
  }, [sessionActive, simPlaying, clockPlaying, tickSimClock]);

  return (
    <StaffShell>
      {detailView ? (
        <TripVehicleDetailView kind={detailView.kind} id={detailView.id} />
      ) : (
        <>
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
        </>
      )}
    </StaffShell>
  );
}
