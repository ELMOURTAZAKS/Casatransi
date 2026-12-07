import { useEffect } from 'react';
import { StaffShell } from './components/shell/StaffShell';
import { AdminView } from './features/admin/AdminView';
import { ControlCenterView } from './features/control/ControlCenterView';
import { FleetView } from './features/fleet/FleetView';
import { IncidentsView } from './features/incidents/IncidentsView';
import { NetworkEditorView } from './features/network/NetworkEditorView';
import { OptimizationView } from './features/optimization/OptimizationView';
import { OverviewView } from './features/overview/OverviewView';
import { PerformanceView } from './features/performance/PerformanceView';
import { ServicePlansView } from './features/plans/ServicePlansView';
import { PublicPassengerView } from './features/public/PublicPassengerView';
import { ReplayView } from './features/replay/ReplayView';
import { SimLabView } from './features/simlab/SimLabView';
import { useTransitStore } from './store/useTransitStore';

export default function App() {
  const { activeSection, setActiveSection, sessionActive, simPlaying, tickSimClock } =
    useTransitStore();

  // Support optional ?view=public query parameter for direct testing
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('view') === 'public') {
        setActiveSection('public');
      }
    }
  }, [setActiveSection]);

  // Simulation clock ticker when active & playing
  useEffect(() => {
    if (!sessionActive || !simPlaying) return;
    const interval = window.setInterval(() => {
      tickSimClock(3);
    }, 1500);
    return () => window.clearInterval(interval);
  }, [sessionActive, simPlaying, tickSimClock]);

  if (activeSection === 'public') {
    return <PublicPassengerView />;
  }

  return (
    <StaffShell>
      {activeSection === 'overview' && <OverviewView />}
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
