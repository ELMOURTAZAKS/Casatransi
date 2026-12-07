import React from 'react';
import { getRouteColor } from '../tokens';

interface RouteTagProps {
  lineCode: string;
  size?: 'sm' | 'md';
}

export const RouteTag: React.FC<RouteTagProps> = ({ lineCode, size = 'md' }) => {
  const bg = getRouteColor(lineCode);
  return (
    <span
      style={{ backgroundColor: bg }}
      className={`inline-flex items-center justify-center rounded-[7px] font-semibold text-white tracking-tight font-mono-tabular whitespace-nowrap shrink-0 shadow-2xs ${
        size === 'sm' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-[12px]'
      }`}
    >
      {lineCode}
    </span>
  );
};
