import React from 'react';
import { getContrastTextColor, getRouteColor } from '../tokens';

interface RouteTagProps {
  lineCode: string;
  colorHex?: string | null;
  size?: 'sm' | 'md';
}

export const RouteTag: React.FC<RouteTagProps> = ({ lineCode, colorHex, size = 'md' }) => {
  const bg = getRouteColor(lineCode, colorHex);
  const fg = getContrastTextColor(bg);
  return (
    <span
      style={{ backgroundColor: bg, color: fg }}
      className={`inline-flex items-center justify-center rounded-[7px] font-semibold tracking-tight font-mono-tabular whitespace-nowrap shrink-0 shadow-2xs border border-black/[0.08] ${
        size === 'sm' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-[12px]'
      }`}
    >
      {lineCode}
    </span>
  );
};
