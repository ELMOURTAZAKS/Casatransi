import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { getRouteColor } from '../../../design-system/tokens';
import type { NetworkOverviewLineRowDto } from '../../../types/api';

interface NetworkTopLinesEChartProps {
  lines: NetworkOverviewLineRowDto[];
  loading: boolean;
  onSelectLine: (routeId: string) => void;
}

export const NetworkTopLinesEChart: React.FC<NetworkTopLinesEChartProps> = ({
  lines,
  loading,
  onSelectLine,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const onSelectRef = useRef(onSelectLine);
  onSelectRef.current = onSelectLine;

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

    const topLines = [...lines]
      .filter((l) => l.scheduledTripsOnDate > 0)
      .sort((a, b) => b.scheduledTripsOnDate - a.scheduledTripsOnDate)
      .slice(0, 12)
      .reverse();

    if (topLines.length === 0) {
      chart.clear();
      return;
    }

    chart.off('click');
    chart.on('click', (params: unknown) => {
      const idx = (params as { dataIndex?: number })?.dataIndex;
      if (typeof idx === 'number' && topLines[idx]) {
        onSelectRef.current(topLines[idx].routeId);
      }
    });

    chart.setOption(
      {
        grid: { top: 18, right: 32, bottom: 24, left: 64 },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          backgroundColor: 'rgba(28, 33, 38, 0.94)',
          borderWidth: 0,
          textStyle: { color: '#FFFFFF', fontSize: 11 },
          formatter: (params: unknown) => {
            const arr = params as { dataIndex: number }[];
            const row = arr?.[0] ? topLines[arr[0].dataIndex] : null;
            if (!row) return '';
            return [
              `<div style="font-weight:600;margin-bottom:2px;">${row.shortName} · ${row.longName}</div>`,
              `<div>Courses / jour : <strong style="font-family:'IBM Plex Mono'">${row.scheduledTripsOnDate}</strong></div>`,
              `<div>Actives maintenant : <strong style="font-family:'IBM Plex Mono'">${row.activeTripsAtClock}</strong></div>`,
              row.avgConsecutiveHeadwayMin !== null
                ? `<div>Intervalle moy. : <strong style="font-family:'IBM Plex Mono'">${row.avgConsecutiveHeadwayMin} min</strong></div>`
                : '',
            ].join('');
          },
        },
        xAxis: {
          type: 'value',
          splitLine: { lineStyle: { color: '#EEF0ED' } },
          axisLabel: { color: '#626D71', fontSize: 10, fontFamily: 'IBM Plex Mono' },
        },
        yAxis: {
          type: 'category',
          data: topLines.map((l) => l.shortName),
          axisLine: { lineStyle: { color: '#DDE1DE' } },
          axisLabel: { color: '#20252A', fontSize: 11, fontFamily: 'IBM Plex Mono', fontWeight: 600 },
        },
        series: [
          {
            name: 'Courses planifiées',
            type: 'bar',
            barMaxWidth: 14,
            cursor: 'pointer',
            data: topLines.map((l) => ({
              value: l.scheduledTripsOnDate,
              itemStyle: {
                color: getRouteColor(l.routeId, l.colorHex),
                borderRadius: [0, 4, 4, 0],
              },
            })),
          },
        ],
      },
      true
    );
    chart.resize();
  }, [lines]);

  const hasActive = lines.some((l) => l.scheduledTripsOnDate > 0);
  const isEmpty = !loading && !hasActive;

  return (
    <div className="h-[250px] w-full relative">
      <div ref={containerRef} className="h-full w-full" />
      {loading && !hasActive && (
        <div className="absolute inset-0 flex items-center justify-center text-[12px] text-[#626D71] bg-white/75">
          Calcul du classement des lignes…
        </div>
      )}
      {isEmpty && (
        <div className="absolute inset-0 flex items-center justify-center text-center px-6 text-[12px] text-[#626D71] bg-white/75">
          Aucune course active sur le réseau pour la date sélectionnée.
        </div>
      )}
    </div>
  );
};
