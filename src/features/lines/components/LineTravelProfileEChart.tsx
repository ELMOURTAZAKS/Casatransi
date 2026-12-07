import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { getRouteColor } from '../../../design-system/tokens';
import type { LineTravelProfileAnalyticsDto } from '../../../types/api';

interface LineTravelProfileEChartProps {
  data: LineTravelProfileAnalyticsDto | null;
  lineColorHex: string;
  loading: boolean;
}

export const LineTravelProfileEChart: React.FC<LineTravelProfileEChartProps> = ({
  data,
  lineColorHex,
  loading,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = echarts.init(containerRef.current, undefined, { renderer: 'canvas' });
    chartRef.current = chart;
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => chart.resize())
        : null;
    ro?.observe(containerRef.current);
    return () => {
      ro?.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    if (!data || data.stops.length === 0) {
      chart.clear();
      return;
    }

    const color = getRouteColor(data.routeId, lineColorHex);
    const labels = data.stops.map((s) => `${s.sequence}. ${s.stopName}`);

    chart.setOption(
      {
        grid: { top: 44, right: 62, bottom: 64, left: 56 },
        legend: {
          top: 2,
          left: 'center',
          textStyle: { fontSize: 11, color: '#626D71' },
        },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          backgroundColor: 'rgba(28, 33, 38, 0.94)',
          borderWidth: 0,
          textStyle: { color: '#FFFFFF', fontSize: 11 },
          formatter: (params: unknown) => {
            const arr = params as { dataIndex: number }[];
            const idx = arr?.[0]?.dataIndex;
            if (idx === undefined) return '';
            const st = data.stops[idx];
            if (!st) return '';
            return [
              `<div style="font-weight:600;margin-bottom:3px;">${st.sequence}. ${st.stopName}</div>`,
              `<div>Distance cumulée : <strong style="font-family:'IBM Plex Mono'">${st.distanceKm} km</strong></div>`,
              `<div>Durée inter-arrêts : <strong style="font-family:'IBM Plex Mono'">${st.segmentScheduledMin} min</strong></div>`,
              `<div>Temps cumulé : <strong style="font-family:'IBM Plex Mono'">${st.cumulativeScheduledMin} min</strong></div>`,
              `<div>Vers terminus : <strong style="font-family:'IBM Plex Mono'">${st.toTerminalScheduledMin} min</strong></div>`,
              st.segmentSpeedKmh !== null
                ? `<div>Vitesse seg. prévue : <strong style="font-family:'IBM Plex Mono'">${st.segmentSpeedKmh} km/h</strong></div>`
                : '',
            ].join('');
          },
        },
        xAxis: {
          type: 'category',
          data: labels,
          axisLine: { lineStyle: { color: '#DDE1DE' } },
          axisLabel: {
            color: '#626D71',
            fontSize: 10,
            rotate: 20,
            width: 78,
            overflow: 'truncate',
          },
        },
        yAxis: [
          {
            type: 'value',
            name: 'Inter-arrêts (min)',
            nameGap: 10,
            nameTextStyle: { color: '#626D71', fontSize: 10, align: 'left' },
            splitLine: { lineStyle: { color: '#EEF0ED' } },
            axisLabel: { color: '#626D71', fontSize: 10, fontFamily: 'IBM Plex Mono' },
          },
          {
            type: 'value',
            name: 'Cumul (min)',
            nameGap: 10,
            nameTextStyle: { color: '#626D71', fontSize: 10, align: 'right' },
            splitLine: { show: false },
            axisLabel: { color: '#626D71', fontSize: 10, fontFamily: 'IBM Plex Mono' },
          },
        ],
        dataZoom: [
          { type: 'inside', xAxisIndex: 0 },
        ],
        series: [
          {
            name: 'Segment inter-arrêts GTFS (min)',
            type: 'bar',
            yAxisIndex: 0,
            barMaxWidth: 18,
            itemStyle: { color: '#F5C400', borderRadius: [4, 4, 0, 0] },
            data: data.stops.map((s) => s.segmentScheduledMin),
          },
          {
            name: 'Temps cumulé depuis départ (min)',
            type: 'line',
            yAxisIndex: 1,
            smooth: true,
            symbolSize: 5,
            lineStyle: { width: 2.4, color },
            itemStyle: { color },
            data: data.stops.map((s) => s.cumulativeScheduledMin),
          },
        ],
      },
      true
    );
    chart.resize();
  }, [data, lineColorHex]);

  const isEmpty = !loading && (!data || data.stops.length === 0);

  return (
    <div className="h-full flex flex-col relative">
      {data && data.stops.length > 0 && (
        <div className="px-4 pt-2 pb-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#626D71] shrink-0">
          <span className="font-mono-tabular">
            Échantillon théorique : <strong className="text-[#20252A]">{data.scheduledSampleCount}</strong> course(s) ·{' '}
            Observé AVL : <strong className="text-[#64748B]">{data.observedSampleCount} (Indisponible)</strong>
          </span>
          <span className="font-mono-tabular text-[#286395] font-medium">
            Molette pour zoomer · Apache ECharts
          </span>
        </div>
      )}
      <div ref={containerRef} className="flex-1 min-h-0 w-full" />
      {loading && !data && (
        <div className="absolute inset-0 flex items-center justify-center text-[12px] text-[#626D71] bg-white/75">
          Calcul du profil de parcours GTFS…
        </div>
      )}
      {isEmpty && (
        <div className="absolute inset-0 flex items-center justify-center text-[12px] text-[#626D71] bg-white/75">
          Aucun profil de temps disponible pour ce parcours.
        </div>
      )}
    </div>
  );
};
