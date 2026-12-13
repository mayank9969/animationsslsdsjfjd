import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement>;
const base = (p: P) => ({
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  ...p,
});

export const Play = (p: P) => (
  <svg {...base(p)} fill="currentColor" stroke="none">
    <path d="M8 5.5v13l11-6.5z" />
  </svg>
);
export const Pause = (p: P) => (
  <svg {...base(p)} fill="currentColor" stroke="none">
    <rect x="6.5" y="5" width="4" height="14" rx="1" />
    <rect x="13.5" y="5" width="4" height="14" rx="1" />
  </svg>
);
export const Restart = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 5v5h5" />
    <path d="M4.6 10a8 8 0 1 1 2.1 8.3" />
  </svg>
);
export const Prev = (p: P) => (
  <svg {...base(p)}>
    <path d="M15 6 8.5 12 15 18" />
    <path d="M5.5 6v12" />
  </svg>
);
export const Next = (p: P) => (
  <svg {...base(p)}>
    <path d="m9 6 6.5 6L9 18" />
    <path d="M18.5 6v12" />
  </svg>
);
export const Camera = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 8.5h3l1.5-2h7L17 8.5h3v10H4z" />
    <circle cx="12" cy="13" r="3.2" />
  </svg>
);
export const Download = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 3v11" />
    <path d="m7.5 10 4.5 4.5L16.5 10" />
    <path d="M4 20h16" />
  </svg>
);
export const Film = (p: P) => (
  <svg {...base(p)}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" />
  </svg>
);
export const Clock = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);
export const Arrow = (p: P) => (
  <svg {...base(p)}>
    <path d="M5 12h14" />
    <path d="m14 7 5 5-5 5" />
  </svg>
);
export const Check = (p: P) => (
  <svg {...base(p)}>
    <path d="m4 12.5 5 5L20 6.5" />
  </svg>
);
export const Scissors = (p: P) => (
  <svg {...base(p)}>
    <circle cx="6" cy="7" r="2.5" />
    <circle cx="6" cy="17" r="2.5" />
    <path d="M8 8.5 20 19M8 15.5 20 5" />
  </svg>
);
export const Expand = (p: P) => (
  <svg {...base(p)}>
    <path d="M9 4H4v5M15 4h5v5M15 20h5v-5M9 20H4v-5" />
  </svg>
);
export const Volume = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 10v4h3l4 3V7L7 10z" />
    <path d="m15 9 4 6M19 9l-4 6" />
  </svg>
);
export const Rupee = (p: P) => (
  <svg {...base(p)}>
    <path d="M7 5h10M7 9h10M15 5c0 4-3 5-8 5l7 9" />
  </svg>
);
