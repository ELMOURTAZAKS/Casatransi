import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Languages,
  MapPin,
  RotateCcw,
  Search,
  Smartphone,
  Star,
} from 'lucide-react';
import { transitMockAdapter } from '../../data/mockAdapter';
import { CasaTransitLogo } from '../../design-system/components/CasaTransitLogo';
import { RouteTag } from '../../design-system/components/RouteTag';
import { getRouteColor } from '../../design-system/tokens';
import { useTransitStore } from '../../store/useTransitStore';
import { CasablancaMap } from '../control/CasablancaMap';

interface PublicArrival {
  id: string;
  lineCode: 'L033' | 'L082' | 'L139';
  patternId: string;
  destinationFr: string;
  destinationAr: string;
  etaMin: number | null;
  sourceKind: 'forecast' | 'scheduled' | 'historical' | 'unavailable';
}

export const PublicPassengerView: React.FC = () => {
  const {
    publicLang,
    setPublicLang,
    publicFavStopIds,
    togglePublicFavStop,
    resetPublicFavourites,
    patterns,
    incidents,
    simClockSec,
    simPlaying,
    setActiveSection,
  } = useTransitStore();

  const stops = useMemo(() => transitMockAdapter.getStops(), []);
  const observations = useMemo(
    () => transitMockAdapter.getObservationsAtClock(simClockSec, patterns),
    [simClockSec, patterns]
  );

  const isAr = publicLang === 'ar';
  const [search, setSearch] = useState('');
  const [selectedStopId, setSelectedStopId] = useState<string>('STP-MR03');
  const [activeTab, setActiveTab] = useState<'departures' | 'map' | 'alerts' | 'favs'>('departures');
  const [sheetExpanded, setSheetExpanded] = useState(true);
  const [mobilePreviewFrame, setMobilePreviewFrame] = useState(false);

  const t = {
    disclaimer: isAr
      ? 'نموذج أكاديمي · مواقيت محاكاة تجريبية غير رسمية (ليست بيانات CasaBus حقيقية)'
      : 'Simulation académique · Horaires démo non officiels (pas de données temps réel CasaBus)',
    backStaff: isAr ? 'واجهة الموظفين' : 'Espace Exploitation',
    searchPlaceholder: isAr ? 'ابحث عن محطة أو خط (مثال: المعاريف، L139)...' : 'Rechercher un arrêt ou une ligne (ex. Maârif, L139)...',
    nearbyTitle: isAr ? 'المحطات القريبة والمغادرة' : 'Arrêts & prochains passages',
    tabDepartures: isAr ? 'المواقيت' : 'Passages',
    tabMap: isAr ? 'الخريطة' : 'Carte',
    tabAlerts: isAr ? 'التنبيهات' : 'Info trafic',
    tabFavs: isAr ? 'المفضلة' : 'Favoris',
    resetFavs: isAr ? 'إعادة ضبط المفضلة' : 'Réinitialiser favoris',
    emptyFavs: isAr ? 'لا توجد محطات مفضلة محفوظة.' : 'Aucun arrêt favori enregistré.',
    srcForecast: isAr ? 'توقعات (XGBoost)' : 'Prévision (XGBoost)',
    srcScheduled: isAr ? 'مجدول' : 'Planifié',
    srcHistorical: isAr ? 'مرجع تاريخي' : 'Historique',
    srcUnavailable: isAr ? 'توقيت غير متوفر' : 'Indisponible',
    minLabel: isAr ? 'د' : 'min',
    mobileFrame: isAr ? 'معاينة 390px' : 'Cadre 390px',
  };

  const activeStops = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stops
      .filter((s) => !s.id.startsWith('STP-AQ') && !s.id.startsWith('STP-DG'))
      .filter((s) => {
        if (!q) return true;
        return (
          s.nameFr.toLowerCase().includes(q) ||
          s.nameAr.includes(q) ||
          s.code.toLowerCase().includes(q)
        );
      });
  }, [stops, search]);

  const selectedStop = stops.find((s) => s.id === selectedStopId) ?? activeStops[0] ?? stops[0];

  const departuresForStop: PublicArrival[] = useMemo(() => {
    const matchingPatterns = patterns.filter(
      (p) => p.status === 'active' && p.stops.some((ps) => ps.stopId === selectedStop.id)
    );
    const list: PublicArrival[] = [];

    for (const pat of matchingPatterns) {
      const obsOnPat = observations.filter((o) => o.patternId === pat.id);
      if (obsOnPat.length > 0) {
        const obs = obsOnPat[0];
        if (obs.eta.available && obs.eta.nextStopEtaSec) {
          list.push({
            id: `${pat.id}-${obs.vehicleId}`,
            lineCode: pat.lineCode,
            patternId: pat.id,
            destinationFr: pat.directionLabelFr,
            destinationAr: pat.directionLabelAr,
            etaMin: Math.max(1, Math.round(obs.eta.nextStopEtaSec / 60)),
            sourceKind: 'forecast',
          });
        } else {
          list.push({
            id: `${pat.id}-unavail`,
            lineCode: pat.lineCode,
            patternId: pat.id,
            destinationFr: pat.directionLabelFr,
            destinationAr: pat.directionLabelAr,
            etaMin: null,
            sourceKind: 'unavailable',
          });
        }
      }

      list.push({
        id: `${pat.id}-sched`,
        lineCode: pat.lineCode,
        patternId: pat.id,
        destinationFr: pat.directionLabelFr,
        destinationAr: pat.directionLabelAr,
        etaMin: Math.round(pat.targetHeadwaySec / 60) + 4,
        sourceKind: 'scheduled',
      });
    }

    if (list.length > 0) {
      list.push({
        id: 'hist-ref-1',
        lineCode: list[0].lineCode,
        patternId: list[0].patternId,
        destinationFr: list[0].destinationFr,
        destinationAr: list[0].destinationAr,
        etaMin: 22,
        sourceKind: 'historical',
      });
    }
    return list;
  }, [patterns, selectedStop, observations]);

  const publishedAlerts = incidents.filter((i) => i.publicPublished);

  const sourceBadge = (kind: PublicArrival['sourceKind']) => {
    if (kind === 'forecast') {
      return (
        <span className="text-[11px] font-medium text-[#14765A] bg-[#E7F4EF] px-2.5 py-0.5 rounded-[7px]">
          {t.srcForecast}
        </span>
      );
    }
    if (kind === 'scheduled') {
      return (
        <span className="text-[11px] font-medium text-[#626D71] bg-[#EEF0ED] px-2.5 py-0.5 rounded-[7px]">
          {t.srcScheduled}
        </span>
      );
    }
    if (kind === 'historical') {
      return (
        <span className="text-[11px] font-medium text-[#286395] bg-[#EAF2F8] px-2.5 py-0.5 rounded-[7px]">
          {t.srcHistorical}
        </span>
      );
    }
    return (
      <span className="text-[11px] font-medium text-[#A85A16] bg-[#FDF3E7] px-2.5 py-0.5 rounded-[7px]">
        {t.srcUnavailable}
      </span>
    );
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="h-screen w-full ct-canvas-backdrop text-[#20252A] flex flex-col overflow-hidden"
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#1C2126]/95 backdrop-blur-md text-white px-4 h-[54px] flex items-center justify-between gap-2 shrink-0 border-b border-white/[0.08]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setActiveSection('control')}
            className="h-9 px-3 rounded-[10px] bg-white/[0.09] hover:bg-white/[0.16] text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <ArrowLeft className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
            <span className="hidden sm:inline">{t.backStaff}</span>
          </button>
          <CasaTransitLogo lightText />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobilePreviewFrame((v) => !v)}
            className="hidden lg:inline-flex h-9 px-3 rounded-[10px] bg-white/[0.09] hover:bg-white/[0.16] text-[12px] items-center gap-1.5 transition-colors"
          >
            <Smartphone className="w-3.5 h-3.5 text-[#F5C400]" />
            <span>{t.mobileFrame}</span>
          </button>

          <button
            type="button"
            onClick={() => setPublicLang(isAr ? 'fr' : 'ar')}
            className="h-9 px-3.5 rounded-[10px] bg-[#F5C400] hover:bg-[#E2B500] text-[#20252A] text-[12px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shadow-xs"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{isAr ? 'Français' : 'العربية'}</span>
          </button>
        </div>
      </header>

      {/* Academic Disclaimer Banner */}
      <div className="bg-[#FFF6CD]/90 border-b border-[#E5D388] px-4 py-1.5 text-[11px] font-medium text-[#20252A] text-center">
        {t.disclaimer}
      </div>

      {/* Responsive Container */}
      <div
        className={`flex-1 flex flex-col min-h-0 ${
          mobilePreviewFrame
            ? 'w-[390px] h-[780px] max-h-[85vh] mx-auto my-4 border-2 border-[#1C2126] rounded-[24px] overflow-hidden shadow-2xl bg-[#F2F4F1]'
            : 'max-w-6xl w-full mx-auto'
        }`}
      >
        <div
          className={`flex-1 flex flex-col min-h-0 overflow-hidden ${
            mobilePreviewFrame ? '' : 'lg:grid lg:grid-cols-12 lg:gap-5 lg:p-5'
          }`}
        >
          {/* Left / Mobile Main List Column */}
          <div
            className={`flex-1 flex-col min-h-0 overflow-y-auto pb-4 ${
              mobilePreviewFrame
                ? activeTab !== 'map'
                  ? 'flex'
                  : 'hidden'
                : activeTab !== 'map'
                  ? 'flex lg:col-span-6'
                  : 'hidden lg:flex lg:col-span-6'
            }`}
          >
            {/* Search Input */}
            <div className="p-3 lg:p-0 lg:mb-3">
              <div className="ct-glass rounded-[16px] p-2">
                <div className="relative">
                  <Search
                    className={`w-4 h-4 text-[#626D71] absolute top-3 ${
                      isAr ? 'right-3' : 'left-3'
                    }`}
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t.searchPlaceholder}
                    aria-label={t.searchPlaceholder}
                    className={`w-full h-10 rounded-[12px] border border-[#DDE1DE]/80 bg-white/85 text-[13px] ${
                      isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'
                    }`}
                  />
                </div>
              </div>
            </div>

            {activeTab === 'alerts' ? (
              <div className="p-3 lg:p-0 space-y-2.5">
                {publishedAlerts.length === 0 ? (
                  <div className="ct-glass rounded-[16px] p-4 text-[13px] text-[#626D71]">
                    {isAr ? 'لا توجد تنبيهات مرورية نشطة.' : 'Aucune perturbation publiée.'}
                  </div>
                ) : (
                  publishedAlerts.map((al) => (
                    <div
                      key={al.id}
                      className="ct-glass rounded-[16px] border border-[#ECCBA6] p-4 space-y-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <RouteTag lineCode={al.lineCode} size="sm" />
                        <AlertTriangle className="w-4 h-4 text-[#A85A16]" />
                        <span className="font-semibold text-[13px] text-[#20252A]">
                          {isAr ? al.titleAr : al.titleFr}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#626D71]">
                        {isAr ? al.publicMessageAr : al.publicMessageFr}
                      </p>
                    </div>
                  ))
                )}
              </div>
            ) : activeTab === 'favs' ? (
              <div className="p-3 lg:p-0 space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[12px] font-semibold text-[#626D71]">
                    {t.tabFavs} ({publicFavStopIds.length})
                  </span>
                  <button
                    type="button"
                    onClick={resetPublicFavourites}
                    className="text-[11px] font-medium text-[#286395] inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t.resetFavs}</span>
                  </button>
                </div>
                {publicFavStopIds.length === 0 ? (
                  <div className="ct-glass rounded-[16px] p-4 text-[13px] text-[#626D71]">
                    {t.emptyFavs}
                  </div>
                ) : (
                  publicFavStopIds.map((id) => {
                    const st = stops.find((s) => s.id === id);
                    if (!st) return null;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setSelectedStopId(st.id);
                          setActiveTab('departures');
                        }}
                        className="w-full ct-glass rounded-[16px] p-3.5 flex items-center justify-between text-start hover:bg-white transition-colors"
                      >
                        <div>
                          <div className="font-semibold text-[13px]">
                            {isAr ? st.nameAr : st.nameFr}
                          </div>
                          <div className="text-[11px] text-[#626D71] font-mono-tabular">{st.code}</div>
                        </div>
                        <Star className="w-4 h-4 text-[#F5C400] fill-[#F5C400]" />
                      </button>
                    );
                  })
                )}
              </div>
            ) : (
              <div className="space-y-3 px-3 lg:px-0">
                {/* Horizontal Stop Selector Chips (>= 44px touch targets) */}
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {activeStops.slice(0, 8).map((st) => {
                    const isSel = st.id === selectedStop.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setSelectedStopId(st.id)}
                        className={`min-h-[44px] px-3.5 py-2 rounded-[13px] border text-[12px] font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-all ${
                          isSel
                            ? 'bg-[#1C2126] text-white border-[#1C2126] shadow-xs'
                            : 'ct-glass text-[#20252A] hover:bg-white'
                        }`}
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#F5C400]" />
                        <span>{isAr ? st.nameAr : st.nameFr}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Stop Card + Large ETAs */}
                <div className="ct-glass rounded-[18px] overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#DDE1DE]/70 flex items-center justify-between gap-2 bg-[#FFF6CD]/45">
                    <div>
                      <div className="text-[15px] font-semibold text-[#20252A]">
                        {isAr ? selectedStop.nameAr : selectedStop.nameFr}
                      </div>
                      <div className="text-[11px] text-[#626D71] font-mono-tabular">
                        {selectedStop.code} · {selectedStop.zone}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => togglePublicFavStop(selectedStop.id)}
                      aria-label={isAr ? 'إضافة للمفضلة' : 'Basculer favori'}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[12px] hover:bg-white/70"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          publicFavStopIds.includes(selectedStop.id)
                            ? 'text-[#F5C400] fill-[#F5C400]'
                            : 'text-[#626D71]'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="divide-y divide-[#EEF0ED] bg-white/60">
                    {departuresForStop.map((dep) => (
                      <div
                        key={dep.id}
                        className="px-4 py-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <RouteTag lineCode={dep.lineCode} />
                            <span className="font-semibold text-[13px] text-[#20252A] truncate">
                              {isAr ? dep.destinationAr : dep.destinationFr}
                            </span>
                          </div>
                          <div>{sourceBadge(dep.sourceKind)}</div>
                        </div>

                        <div className="text-end shrink-0">
                          {dep.etaMin !== null ? (
                            <div
                              style={{ color: getRouteColor(dep.lineCode) }}
                              className="font-mono-tabular text-[22px] font-bold leading-none"
                            >
                              {dep.etaMin}{' '}
                              <span className="text-[12px] font-medium">{t.minLabel}</span>
                            </div>
                          ) : (
                            <div className="text-[13px] font-semibold text-[#A85A16]">—</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right / Mobile Map + Expandable Frosted Bottom Sheet */}
          <div
            className={`flex-1 flex-col min-h-0 relative ${
              mobilePreviewFrame
                ? activeTab === 'map'
                  ? 'flex'
                  : 'hidden'
                : activeTab === 'map'
                  ? 'flex lg:col-span-6 lg:rounded-[18px] lg:border lg:border-[#DDE1DE] lg:overflow-hidden lg:shadow-sm'
                  : 'hidden lg:flex lg:col-span-6 lg:rounded-[18px] lg:border lg:border-[#DDE1DE] lg:overflow-hidden lg:shadow-sm'
            }`}
          >
            <CasablancaMap
              patterns={patterns}
              stops={stops}
              observations={observations}
              incidents={[]}
              selectedLineFilter="ALL"
              selectedPatternId="L139_dir1_p7"
              selectedVehicleId={null}
              followSelectedBus={false}
              simPlaying={simPlaying}
              simClockSec={simClockSec}
              readOnly
              locale={publicLang}
              onSelectVehicle={() => undefined}
              onSelectStop={setSelectedStopId}
            />

            {/* Expandable Frosted Glass Bottom Sheet on Map */}
            <div className="ct-glass border-t border-white/60 px-4 py-3 space-y-2 z-20">
              <button
                type="button"
                onClick={() => setSheetExpanded((v) => !v)}
                className="w-full min-h-[36px] flex items-center justify-between text-[13px] font-semibold text-[#20252A]"
              >
                <span>{isAr ? selectedStop.nameAr : selectedStop.nameFr}</span>
                {sheetExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
              </button>
              {sheetExpanded && (
                <div className="flex flex-wrap gap-2 pb-1">
                  {departuresForStop.slice(0, 3).map((d) => (
                    <div
                      key={d.id}
                      className="rounded-[11px] border border-[#DDE1DE] bg-white/85 px-3 py-1.5 text-[12px] flex items-center gap-2"
                    >
                      <RouteTag lineCode={d.lineCode} size="sm" />
                      <span className="font-mono-tabular font-bold">
                        {d.etaMin !== null ? `${d.etaMin} ${t.minLabel}` : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Bottom Tab Bar (Thumb zone, >= 44px touch targets) */}
        <nav
          aria-label={isAr ? 'تنقل المسافرين' : 'Navigation voyageur'}
          className={`${
            mobilePreviewFrame ? 'flex' : 'flex lg:hidden'
          } sticky bottom-0 z-30 h-14 ct-glass border-t border-[#DDE1DE] grid grid-cols-4 shrink-0`}
        >
          {(
            [
              ['departures', t.tabDepartures],
              ['map', t.tabMap],
              ['alerts', t.tabAlerts],
              ['favs', t.tabFavs],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`min-h-[44px] flex flex-col items-center justify-center text-[11px] font-semibold transition-colors ${
                activeTab === id
                  ? 'bg-[#FFF6CD]/90 text-[#20252A] border-t-2 border-[#F5C400]'
                  : 'text-[#626D71]'
              }`}
            >
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
};
