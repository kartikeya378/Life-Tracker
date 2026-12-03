import React from 'react';

interface BrandLogoProps {
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = 'w-9 h-9' }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`${className} shrink-0 rounded-xl shadow-sm shadow-brand-500/25`}
    >
      <defs>
        <linearGradient id="lifetrack-brand-grad" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="55%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#lifetrack-brand-grad)" />
      <circle
        cx="32"
        cy="32"
        r="21"
        stroke="#FFFFFF"
        strokeOpacity="0.22"
        strokeWidth="3.2"
      />
      <path
        d="M15 35H24.5L30 22L36.5 42L42.5 29H49"
        stroke="#FFFFFF"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="49" cy="29" r="3.4" fill="#A7F3D0" />
    </svg>
  );
};
