'use client';

import React from 'react';

export function NexusMark({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="nexus-stroke" x1="18" y1="16" x2="96" y2="104" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8B5CF6" />
          <stop offset="0.4" stopColor="#38BDF8" />
          <stop offset="1" stopColor="#22D3EE" />
        </linearGradient>
        <radialGradient id="nexus-core" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(60 58) rotate(90) scale(48)">
          <stop stopColor="#7DD3FC" stopOpacity="0.95" />
          <stop offset="0.55" stopColor="#0EA5E9" stopOpacity="0.25" />
          <stop offset="1" stopColor="#020617" stopOpacity="0" />
        </radialGradient>
        <filter id="nexus-glow" x="-40" y="-40" width="200" height="200" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <circle cx="60" cy="60" r="42" fill="url(#nexus-core)" />
      <g filter="url(#nexus-glow)" stroke="url(#nexus-stroke)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M60 14 97 35v49L60 106 23 84V35L60 14Z" opacity="0.95" />
        <path d="M60 14v92" />
        <path d="M23 35 60 57l37-22" />
        <path d="M23 84 60 57l37 27" />
        <path d="M60 57 37 43" opacity="0.85" />
        <path d="M60 57 83 43" opacity="0.85" />
      </g>
    </svg>
  );
}

export function NexusWordmark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex flex-col">
      <div
        className={`font-semibold tracking-[0.18em] text-transparent bg-clip-text bg-[linear-gradient(90deg,#d8b4fe_0%,#7dd3fc_40%,#67e8f9_100%)] ${
          compact ? 'text-base' : 'text-2xl'
        }`}
      >
        NEXUS LAB
      </div>
      <div className={`${compact ? 'text-[10px]' : 'text-xs'} uppercase tracking-[0.28em] text-slate-500`}>
        Intelligent Engineering OS
      </div>
    </div>
  );
}

export function NexusBrand({
  compact = false,
  className = '',
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className={`rounded-2xl border border-cyan-500/20 bg-cyan-500/5 shadow-[0_0_30px_rgba(34,211,238,0.18)] ${compact ? 'p-1.5' : 'p-2'}`}>
        <NexusMark className={compact ? 'h-8 w-8' : 'h-10 w-10'} />
      </div>
      <NexusWordmark compact={compact} />
    </div>
  );
}
