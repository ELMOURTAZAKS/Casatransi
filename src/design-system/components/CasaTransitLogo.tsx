import React from 'react';

interface CasaTransitLogoProps {
  compact?: boolean;
  lightText?: boolean;
}

export const CasaTransitLogo: React.FC<CasaTransitLogoProps> = ({
  compact = false,
  lightText = true,
}) => {
  return (
    <div className="flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        width="30"
        height="30"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-xs"
      >
        <rect x="1" y="1" width="26" height="26" rx="8" fill="#F5C400" />
        <path
          d="M7 9.5C7 8.11929 8.11929 7 9.5 7H18.5C19.8807 7 21 8.11929 21 9.5V17.5C21 18.6046 20.1046 19.5 19 19.5H9C7.89543 19.5 7 18.6046 7 17.5V9.5Z"
          fill="#20252A"
        />
        <rect x="9" y="9" width="10" height="4.5" rx="1.5" fill="#F6F7F5" />
        <circle cx="10.5" cy="16.75" r="1.15" fill="#F5C400" />
        <circle cx="17.5" cy="16.75" r="1.15" fill="#F5C400" />
        <path d="M9.5 21.5H18.5" stroke="#20252A" strokeWidth="1.75" strokeLinecap="round" />
      </svg>
      {!compact && (
        <span
          className={`text-[15px] font-semibold tracking-tight ${
            lightText ? 'text-[#F6F7F5]' : 'text-[#20252A]'
          }`}
        >
          CasaTransit
        </span>
      )}
    </div>
  );
};
