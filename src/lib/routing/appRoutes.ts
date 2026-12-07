import type { DetailViewTarget } from '../../store/useTransitStore';
import type { RouteCode, WorkspaceSection } from '../../types/transit';

export interface ParsedAppRoute {
  section: WorkspaceSection;
  lineCode: RouteCode | null;
  incidentId: string | null;
  detailView: DetailViewTarget;
}

const SECTION_PATH_MAP: Record<WorkspaceSection, string> = {
  overview: '/overview',
  lines: '/lines',
  control: '/control',
  incidents: '/incidents',
  network: '/network',
  fleet: '/fleet',
  plans: '/plans',
  optimization: '/optimization',
  simlab: '/simlab',
  replay: '/replay',
  performance: '/performance',
  admin: '/admin',
};

const PATH_TO_SECTION: Record<string, WorkspaceSection> = {
  '': 'overview',
  '/': 'overview',
  '/overview': 'overview',
  '/lines': 'lines',
  '/control': 'control',
  '/incidents': 'incidents',
  '/network': 'network',
  '/fleet': 'fleet',
  '/plans': 'plans',
  '/optimization': 'optimization',
  '/simlab': 'simlab',
  '/replay': 'replay',
  '/performance': 'performance',
  '/admin': 'admin',
};

export function parseAppPath(pathname: string): ParsedAppRoute | null {
  const clean = pathname.replace(/\/+$/, '') || '/';

  const tripMatch = /^\/trips\/([^/]+)$/.exec(clean);
  if (tripMatch) {
    return {
      section: 'control',
      lineCode: null,
      incidentId: null,
      detailView: { kind: 'trip', id: decodeURIComponent(tripMatch[1]) },
    };
  }

  const vehicleMatch = /^\/vehicles\/([^/]+)$/.exec(clean);
  if (vehicleMatch) {
    return {
      section: 'control',
      lineCode: null,
      incidentId: null,
      detailView: { kind: 'vehicle', id: decodeURIComponent(vehicleMatch[1]) },
    };
  }

  const lineMatch = /^\/lines\/([^/]+)$/.exec(clean);
  if (lineMatch) {
    return {
      section: 'lines',
      lineCode: decodeURIComponent(lineMatch[1]),
      incidentId: null,
      detailView: null,
    };
  }

  const incidentMatch = /^\/incidents\/([^/]+)$/.exec(clean);
  if (incidentMatch) {
    return {
      section: 'incidents',
      lineCode: null,
      incidentId: decodeURIComponent(incidentMatch[1]),
      detailView: null,
    };
  }

  const directSection = PATH_TO_SECTION[clean];
  if (directSection) {
    return {
      section: directSection,
      lineCode: null,
      incidentId: null,
      detailView: null,
    };
  }

  return null;
}

export function serializeAppPath(state: {
  activeSection: WorkspaceSection;
  selectedLineCode: RouteCode | null;
  selectedIncidentId: string | null;
  detailView: DetailViewTarget;
}): string {
  if (state.detailView?.kind === 'trip') {
    return `/trips/${encodeURIComponent(state.detailView.id)}`;
  }
  if (state.detailView?.kind === 'vehicle') {
    return `/vehicles/${encodeURIComponent(state.detailView.id)}`;
  }
  if (state.activeSection === 'lines' && state.selectedLineCode) {
    return `/lines/${encodeURIComponent(state.selectedLineCode)}`;
  }
  if (state.activeSection === 'incidents' && state.selectedIncidentId) {
    return `/incidents/${encodeURIComponent(state.selectedIncidentId)}`;
  }
  return SECTION_PATH_MAP[state.activeSection] ?? '/overview';
}
