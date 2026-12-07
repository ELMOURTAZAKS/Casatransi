import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import type { LineFrequencyProfileDto } from '../../../types/api';

interface LineFrequencyEChartProps {
  profile: LineFrequencyProfileDto | null;
  loading: boolean;
}

export const LineFrequencyEChart: React.FC<LineFrequencyEChartProps> = ({
  profile,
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

    if (!profile || profile.totalDepartures === 0) {
      chart.clear();
      return;
    }

    chart.setOption(
      {
        grid: { top: 46, right: 62, bottom: 28, left: 52 },
        legend: {
          top: 2,
          left: 'center',
          textStyle: { fontSize: 11, color: '#626D71' },
        },
        tooltip: {
          trigger: 'axis',
          backgroundColor: 'rgba(28, 33, 38, 0.94)',
          borderWidth: 0,
          textStyle: { color: '#FFFFFF', fontSize: 11 },
          formatter: (params: unknown) => {
            const arr = params as { dataIndex: number }[];
            const b = arr?.[0] ? profile.hourlyBuckets[arr[0].dataIndex] : null;
            if (!b) return '';
            return [
              `<div style="font-weight:600;margin-bottom:2px;">Plage ${b.hourLabel}</div>`,
              `<div>Départs GTFS : <strong style="font-family:'IBM Plex Mono'">${b.departureCount}</strong></div>`,
              `<div>Intervalle entre départs consécutifs : <strong style="font-family:'IBM Plex Mono'">${b.consecutiveHeadwayMin !== null ? `${b.consecutiveHeadwayMin} min` : '—'}</strong></div>`,
              `<div>Taux horaire (60 / départs) : <strong style="font-family:'IBM Plex Mono'">${b.hourlyRateHeadwayMin !== null ? `${b.hourlyRateHeadwayMin} min` : '—'}</strong></div>`,
            ].join('');
          },
        },
        xAxis: {
          type: 'category',
          data: profile.hourlyBuckets.map((b) => b.hourLabel),
          axisLine: { lineStyle: { color: '#DDE1DE' } },
          axisLabel: { color: '#626D71', fontSize: 10, fontFamily: 'IBM Plex Mono' },
        },
        yAxis: [
          {
            type: 'value',
            name: 'Départs / h',
            minInterval: 1,
            nameGap: 10,
            nameTextStyle: { color: '#626D71', fontSize: 10, align: 'left' },
            splitLine: { lineStyle: { color: '#EEF0ED' } },
            axisLabel: { color: '#626D71', fontSize: 10, fontFamily: 'IBM Plex Mono' },
          },
          {
            type: 'value',
            name: 'Intervalle (min)',
            nameGap: 10,
            nameTextStyle: { color: '#626D71', fontSize: 10, align: 'right' },
            splitLine: { show: false },
            axisLabel: { color: '#626D71', fontSize: 10, fontFamily: 'IBM Plex Mono' },
          },
        ],
        series: [
          {
            name: 'Départs planifiés / heure',
            type: 'bar',
            yAxisIndex: 0,
            barMaxWidth: 20,
            itemStyle: { color: '#1C2126', borderRadius: [4, 4, 0, 0] },
            data: profile.hourlyBuckets.map((b) => b.departureCount),
          },
          {
            name: 'Intervalle consécutif (min)',
            type: 'line',
            yAxisIndex: 1,
            connectNulls: false,
            smooth: true,
            symbolSize: 5,
            lineStyle: { width: 2.2, color: '#2872AB' },
            itemStyle: { color: '#2872AB' },
            data: profile.hourlyBuckets.map((b) => b.consecutiveHeadwayMin),
          },
          {
            name: 'Cadence horaire 60/N (min)',
            type: 'line',
            yAxisIndex: 1,
            connectNulls: false,
            smooth: true,
            symbolSize: 4,
            lineStyle: { width: 1.8, type: 'dashed', color: '#14765A' },
            itemStyle: { color: '#14765A' },
            data: profile.hourlyBuckets.map((b) => b.hourlyRateHeadwayMin),
          },
        ],
      },
      true
    );
    chart.resize();
  }, [profile]);

  const isEmpty = !loading && (!profile || profile.totalDepartures === 0);

  return (
    <div className="h-full flex flex-col relative">
      {profile && profile.totalDepartures > 0 && (
        <div className="px-4 pt-2 pb-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#626D71] shrink-0">
          <span className="font-mono-tabular">
            {profile.totalDepartures} départs · Intervalle moy.{' '}
            <strong className="text-[#20252A]">
              {profile.overallAvgHeadwayMin !== null ? `${profile.overallAvgHeadwayMin} min` : '—'}
            </strong>{' '}
            · Pointe{' '}
            <strong className="text-[#14765A]">
              {profile.peakHeadwayMin !== null ? `${profile.peakHeadwayMin} min` : '—'}
            </strong>
          </span>
          <span className="font-mono-tabular text-[#626D71]">
            {profile.calendarScopeLabel}
          </span>
        </div>
      )}

      <div ref={containerRef} className="flex-1 min-h-0 w-full" />

      {loading && !profile && (
        <div className="absolute inset-0 flex items-center justify-center text-[12px] text-[#626D71] bg-white/75">
          Calcul de la grille de fréquences GTFS…
        </div>
      )}

      {isEmpty && (
        <div className="absolute inset-0 flex items-center justify-center text-center px-6 text-[12px] text-[#626D71] bg-white/75">
          {profile?.emptyReason ?? 'Aucun départ planifié sur ce calendrier pour ce parcours.'}
        </div>
      )}
    </div>
  );
};
