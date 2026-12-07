import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { formatSecondsToHM } from '../../../lib/timeFormat';
import type { NetworkOverviewHourlyPointDto } from '../../../types/api';

interface NetworkHourlyLoadEChartProps {
  points: NetworkOverviewHourlyPointDto[];
  clockSec: number;
  loading: boolean;
}

export const NetworkHourlyLoadEChart: React.FC<NetworkHourlyLoadEChartProps> = ({
  points,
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

    const total = points.reduce((acc, p) => acc + p.departuresCount, 0);
    if (points.length === 0 || total === 0) {
      chart.clear();
      return;
    }

    const currentHour = Math.floor(clockSec / 3600);
    const currentLabel = `${String(currentHour).padStart(2, '0')}h`;

    chart.setOption(
      {
        grid: { top: 44, right: 52, bottom: 28, left: 52 },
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
        },
        xAxis: {
          type: 'category',
          data: points.map((p) => p.hourLabel),
          axisLine: { lineStyle: { color: '#DDE1DE' } },
          axisLabel: { color: '#626D71', fontSize: 10, fontFamily: 'IBM Plex Mono' },
        },
        yAxis: [
          {
            type: 'value',
            name: 'Départs / h',
            nameGap: 10,
            nameTextStyle: { color: '#626D71', fontSize: 10, align: 'left' },
            splitLine: { lineStyle: { color: '#EEF0ED' } },
            axisLabel: { color: '#626D71', fontSize: 10, fontFamily: 'IBM Plex Mono' },
          },
          {
            type: 'value',
            name: 'Courses actives',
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
            data: points.map((p) => p.departuresCount),
          },
          {
            name: 'Courses simultanées (théorique)',
            type: 'line',
            yAxisIndex: 1,
            smooth: true,
            symbolSize: 5,
            lineStyle: { width: 2.4, color: '#2872AB' },
            itemStyle: { color: '#2872AB' },
            areaStyle: { color: 'rgba(40, 114, 171, 0.10)' },
            data: points.map((p) => p.activeTripsCount),
            markLine: points.some((p) => p.hourLabel === currentLabel)
              ? {
                  symbol: 'none',
                  silent: true,
                  lineStyle: { color: '#B52D3D', width: 1.5, type: 'dashed' },
                  label: {
                    formatter: formatSecondsToHM(clockSec),
                    color: '#B52D3D',
                    fontSize: 10,
                    fontFamily: 'IBM Plex Mono',
                  },
                  data: [{ xAxis: currentLabel }],
                }
              : undefined,
          },
        ],
      },
      true
    );
    chart.resize();
  }, [points, clockSec]);

  const total = points.reduce((acc, p) => acc + p.departuresCount, 0);
  const isEmpty = !loading && total === 0;

  return (
    <div className="h-[250px] w-full relative">
      <div ref={containerRef} className="h-full w-full" />
      {loading && total === 0 && (
        <div className="absolute inset-0 flex items-center justify-center text-[12px] text-[#626D71] bg-white/75">
          Chargement de la charge horaire GTFS…
        </div>
      )}
      {isEmpty && (
        <div className="absolute inset-0 flex items-center justify-center text-center px-6 text-[12px] text-[#626D71] bg-white/75">
          Aucun départ planifié sur cette date de service. Sélectionnez une date dans la période de validité GTFS.
        </div>
      )}
    </div>
  );
};
