import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  CheckCircle2,
  HelpCircle,
  Info,
} from 'lucide-react';
import type { DataSourceKind, OperationalStatus } from '../../types/transit';

interface StatusBadgeProps {
  status: OperationalStatus | 'info' | 'archived';
  label: string;
  compact?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, label, compact = false }) => {
  const styles: Record<string, string> = {
    normal: 'text-[#14765A] bg-[#E7F4EF]/90 border-[#BBDED1]',
    warning: 'text-[#A85A16] bg-[#FDF3E7]/90 border-[#ECCBA6]',
    critical: 'text-[#B52D3D] bg-[#FCECEF]/90 border-[#ECC1C6]',
    info: 'text-[#286395] bg-[#EAF2F8]/90 border-[#BBD3E6]',
    unknown: 'text-[#64748B] bg-[#F1F4F6]/90 border-[#D5DCE2]',
    archived: 'text-[#626D71] bg-[#EEF0ED]/90 border-[#DDE1DE]',
  };

  const Icon =
    status === 'normal'
      ? CheckCircle2
      : status === 'warning'
        ? AlertTriangle
        : status === 'critical'
          ? AlertCircle
          : status === 'info'
            ? Info
            : status === 'archived'
              ? Archive
              : HelpCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[8px] border font-medium whitespace-nowrap shrink-0 backdrop-blur-xs ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-[12px]'
      } ${styles[status] ?? styles.unknown}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};

interface SourceTagProps {
  source: DataSourceKind;
  customLabel?: string;
}

export const SourceTag: React.FC<SourceTagProps> = ({ source, customLabel }) => {
  const map: Record<DataSourceKind, { label: string; cls: string }> = {
    scheduled: {
      label: 'Planifié',
      cls: 'text-[#626D71]',
    },
    scheduled_gtfs: {
      label: 'GTFS Statique · Planifié',
      cls: 'text-[#286395]',
    },
    observed_sim: {
      label: 'Observé · simulé',
      cls: 'text-[#14765A]',
    },
    predicted_xgb: {
      label: 'Prévision XGBoost',
      cls: 'text-[#286395]',
    },
    candidate_plan: {
      label: 'Plan candidat',
      cls: 'text-[#A85A16]',
    },
    archive_72d: {
      label: 'Archive SUMO 72D',
      cls: 'text-[#20252A]',
    },
    unavailable: {
      label: 'Indisponible',
      cls: 'text-[#64748B]',
    },
  };

  const cfg = map[source];
  return (
    <span className={`inline-flex items-center text-[11px] font-semibold whitespace-nowrap shrink-0 ${cfg.cls}`}>
      {customLabel ?? cfg.label}
    </span>
  );
};
