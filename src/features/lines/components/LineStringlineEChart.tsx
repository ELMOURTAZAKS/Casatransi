import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { getRouteColor } from '../../../design-system/tokens';
import type { LineStringlineAnalyticsDto } from '../../../types/api';

interface LineStringlineEChartProps {
  data: LineStringlineAnalyticsDto | null;
  lineColorHex: string;
  clockSec: number;
  loading: boolean;
}

function formatSecHM(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const LineStringlineEChart: React.FC<LineStringlineEChartProps> = ({
  data,
  lineColorHex,
  clockSec,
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
        ? new ResizeObserver(() => {
            chart.resize();
          })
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

    if (!data || data.trips.length === 0) {
      chart.clear();
      return;
    }

    const color = getRouteColor(data.routeId, lineColorHex);
    const stopLabels = data.stops.map((s) => `${s.sequence}. ${s.stopName}`);
    const minSec = Math.max(4 * 3600, Math.min(...data.trips.map((t) => t.startSec)) - 900);
    const maxSec = Math.max(...data.trips.map((t) => t.endSec)) + 900;

    const series: echarts.SeriesOption[] = data.trips.map((trip) => ({
      name: trip.tripId,
      type: 'line',
      showSymbol: false,
      symbolSize: 4,
      animation: false,
      lineStyle: {
        width: 1.4,
        color,
        opacity: 0.72,
      },
      emphasis: {
        lineStyle: {
          width: 2.8,
          opacity: 1,
          color: '#1C2126',
        },
      },
      data: trip.points.map((pt) => [pt.arrivalSec, pt.sequence - 1]),
    }));

    if (series.length > 0) {
      series[0] = {
        ...series[0],
        markLine: {
          symbol: 'none',
          silent: true,
          animation: false,
          lineStyle: {
            color: '#B52D3D',
            width: 1.5,
            type: 'dashed',
          },
          label: {
            position: 'insideStartTop',
            formatter: `Horloge ${formatSecHM(clockSec)}`,
            fontSize: 10,
            fontFamily: 'IBM Plex Mono',
            color: '#B52D3D',
            backgroundColor: 'rgba(255,255,255,0.9)',
            padding: [2, 5],
            borderRadius: 4,
          },
          data: [{ xAxis: clockSec }],
        },
      };
    }

    chart.setOption(
      {
        grid: {
          top: 26,
          right: 24,
          bottom: 50,
          left: 175,
        },
        tooltip: {
          trigger: 'item',
          backgroundColor: 'rgba(28, 33, 38, 0.94)',
          borderWidth: 0,
          textStyle: { color: '#FFFFFF', fontSize: 11, fontFamily: 'Plus Jakarta Sans' },
          formatter: (params: unknown) => {
            const p = params as { seriesName: string; value: [number, number] };
            if (!p?.value) return '';
            const stopLabel = stopLabels[p.value[1]] ?? `Arrêt ${p.value[1] + 1}`;
            return `<div style="font-family:'IBM Plex Mono',monospace;font-weight:600;margin-bottom:2px;">${p.seriesName}</div><div>${stopLabel}</div><div>Horaire GTFS : <strong>${formatSecHM(p.value[0])}</strong></div>`;
          },
        },
        xAxis: {
          type: 'value',
          min: minSec,
          max: maxSec,
          splitNumber: 8,
          axisLine: { lineStyle: { color: '#DDE1DE' } },
          splitLine: { lineStyle: { color: '#EEF0ED' } },
          axisLabel: {
            color: '#626D71',
            fontSize: 10,
            fontFamily: 'IBM Plex Mono',
            formatter: (val: number) => formatSecHM(val),
          },
        },
        yAxis: {
          type: 'category',
          inverse: true,
          data: stopLabels,
          axisLine: { lineStyle: { color: '#DDE1DE' } },
          splitLine: { show: true, lineStyle: { color: '#F2F4F1' } },
          axisLabel: {
            color: '#20252A',
            fontSize: 10,
            width: 158,
            overflow: 'truncate',
          },
        },
        dataZoom: [
          {
            type: 'inside',
            xAxisIndex: 0,
          },
          {
            type: 'slider',
            xAxisIndex: 0,
            height: 16,
            bottom: 8,
            borderColor: '#DDE1DE',
            fillerColor: 'rgba(245, 196, 0, 0.22)',
            handleStyle: { color: '#1C2126' },
            textStyle: { color: '#626D71', fontSize: 10, fontFamily: 'IBM Plex Mono' },
            labelFormatter: (val: number) => formatSecHM(val),
          },
        ],
        series,
      },
      true
    );
    chart.resize();
  }, [data, lineColorHex, clockSec]);

  const isEmpty = !loading && (!data || data.trips.length === 0);

  return (
    <div className="h-full flex flex-col relative">
      {data && data.trips.length > 0 && (
        <div className="px-4 pt-2 pb-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#626D71] shrink-0">
          <span>
            {data.trips.length} courses GTFS planifiées · {data.stops.length} arrêts (molette ou curseur pour zoomer sur une plage horaire)
          </span>
          <span className="font-mono-tabular text-[#286395] font-medium">
            Planifié GTFS uniquement · Apache ECharts
          </span>
        </div>
      )}

      <div ref={containerRef} className="flex-1 min-h-0 w-full" />

      {loading && !data && (
        <div className="absolute inset-0 flex items-center justify-center text-[12px] text-[#626D71] bg-white/75">
          Chargement du diagramme espace-temps GTFS…
        </div>
      )}

      {isEmpty && (
        <div className="absolute inset-0 flex items-center justify-center text-[12px] text-[#626D71] bg-white/75">
          Aucune course GTFS valide disponible pour ce calendrier sur ce parcours.
        </div>
      )}
    </div>
  );
};
