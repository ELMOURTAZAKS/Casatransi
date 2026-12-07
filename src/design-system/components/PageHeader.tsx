import React from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  tabs?: React.ReactNode;
}

/**
 * Shared architectural workspace header ensuring every CasaTransit page
 * shares one calm visual rhythm, typographic hierarchy, and clean dividers.
 */
export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  meta,
  actions,
  tabs,
}) => {
  return (
    <div className="shrink-0 px-6 pt-5 pb-4 border-b border-black/[0.06] bg-white/60 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3.5">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-[20px] font-semibold tracking-tight text-[#20252A] leading-tight">
              {title}
            </h2>
            {meta && (
              <div className="text-[12px] text-[#626D71] flex flex-wrap items-center gap-2">{meta}</div>
            )}
          </div>
          {subtitle && (
            <p className="mt-1 text-[13px] text-[#626D71] max-w-3xl leading-snug">{subtitle}</p>
          )}
        </div>

        {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0 lg:pt-0.5">{actions}</div>}
      </div>

      {tabs && <div className="max-w-[1440px] mx-auto mt-3.5">{tabs}</div>}
    </div>
  );
};
