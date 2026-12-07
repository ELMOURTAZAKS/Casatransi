export const CT_COLORS = {
  yellow: '#F5C400',
  yellowHover: '#E2B500',
  yellowTint: '#FFF6CD',
  ink: '#20252A',
  rail: '#1C2126',
  railHover: '#2B3238',
  railBorder: 'rgba(255, 255, 255, 0.10)',
  canvas: '#F2F4F1',
  surface: '#FFFFFF',
  surfaceGlass: 'rgba(255, 255, 255, 0.78)',
  surfaceGlassStrong: 'rgba(255, 255, 255, 0.88)',
  muted: '#EEF0ED',
  border: '#DDE1DE',
  borderGlass: 'rgba(255, 255, 255, 0.65)',
  textSecondary: '#626D71',

  semantic: {
    normal: '#14765A',
    normalBg: '#E7F4EF',
    warning: '#A85A16',
    warningBg: '#FDF3E7',
    critical: '#B52D3D',
    criticalBg: '#FCECEF',
    info: '#286395',
    infoBg: '#EAF2F8',
    unknown: '#64748B',
    unknownBg: '#F1F4F6',
  },

  routes: {
    L033: '#2872AB',
    L082: '#17836F',
    L139: '#8153A6',
  },
} as const;

export const CT_RADIUS = {
  dock: '20px',
  panel: '16px',
  card: '14px',
  control: '10px',
  badge: '8px',
} as const;

export const CT_MOTION = {
  easeOutExpo: [0.22, 1, 0.36, 1] as const,
  panelMs: 220,
  microMs: 140,
} as const;

export type MapStyleId = 'urban' | 'light' | 'satellite' | 'dark' | 'schematic';

export interface MapStyleOption {
  id: MapStyleId;
  labelFr: string;
  labelAr: string;
  tiles: string[];
  attribution: string;
  isDark: boolean;
}

export const MAP_STYLES: MapStyleOption[] = [
  {
    id: 'urban',
    labelFr: 'Plan urbain',
    labelAr: 'خريطة حضرية',
    tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    attribution: '© OpenStreetMap contributors',
    isDark: false,
  },
  {
    id: 'light',
    labelFr: 'Épuré clair',
    labelAr: 'خريطة فاتحة',
    tiles: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    ],
    attribution: '© Esri · HERE · Garmin · OpenStreetMap',
    isDark: false,
  },
  {
    id: 'satellite',
    labelFr: 'Satellite',
    labelAr: 'أقمار صناعية',
    tiles: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    ],
    attribution: '© Esri · Maxar · Earthstar Geographics',
    isDark: true,
  },
  {
    id: 'dark',
    labelFr: 'Nocturne',
    labelAr: 'وضع ليلي',
    tiles: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    ],
    attribution: '© Esri · HERE · Garmin',
    isDark: true,
  },
  {
    id: 'schematic',
    labelFr: 'Schéma GTFS',
    labelAr: 'مخطط هندسي',
    tiles: [],
    attribution: 'Projection WGS84 locale',
    isDark: false,
  },
];

export type RouteCode = string;

export function getRouteColor(lineCode: string, gtfsColorHex?: string | null): string {
  if (gtfsColorHex && /^#[0-9A-Fa-f]{6}$/.test(gtfsColorHex)) {
    // Guard against near-white GTFS colors on light map/table surfaces
    const r = Number.parseInt(gtfsColorHex.slice(1, 3), 16);
    const g = Number.parseInt(gtfsColorHex.slice(3, 5), 16);
    const b = Number.parseInt(gtfsColorHex.slice(5, 7), 16);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (lum < 0.88) return gtfsColorHex;
  }
  if (lineCode === 'L033') return CT_COLORS.routes.L033;
  if (lineCode === 'L082') return CT_COLORS.routes.L082;
  if (lineCode === 'L139') return CT_COLORS.routes.L139;
  return '#2872AB';
}

export function getContrastTextColor(bgHex: string): string {
  if (!/^#[0-9A-Fa-f]{6}$/.test(bgHex)) return '#FFFFFF';
  const r = Number.parseInt(bgHex.slice(1, 3), 16);
  const g = Number.parseInt(bgHex.slice(3, 5), 16);
  const b = Number.parseInt(bgHex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#1C2126' : '#FFFFFF';
}

