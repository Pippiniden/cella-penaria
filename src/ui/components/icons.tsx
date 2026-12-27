// 線画アイコン（24px グリッド）。色は currentColor に従う。

type Props = { className?: string };

const base = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

export const IconToday = ({ className }: Props) => (
  <svg {...base} className={className}>
    <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
    <path d="M3.5 9.5h17M8 3v4M16 3v4" />
    <circle cx="12" cy="14.5" r="1.6" />
  </svg>
);

export const IconStock = ({ className }: Props) => (
  <svg {...base} className={className}>
    <rect x="5" y="2.5" width="14" height="19" rx="2.5" />
    <path d="M5 9.5h14M8.5 5.5v2M8.5 12.5v4" />
  </svg>
);

export const IconRecipe = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H18v15H6.5A1.5 1.5 0 0 0 5 19.5z" />
    <path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H18v-3M9 7.5h5M9 11h3" />
  </svg>
);

export const IconShopping = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M3 4h2.5l2 11h10l2-8H7" />
    <circle cx="9.5" cy="19" r="1.4" />
    <circle cx="16.5" cy="19" r="1.4" />
  </svg>
);

export const IconSettings = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="17" r="2" />
  </svg>
);

export const IconBack = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
);

export const IconClose = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export const IconPlus = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const IconShare = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M12 15V4M8 7.5L12 3.5l4 4M6 11.5H5v8.5h14v-8.5h-1" />
  </svg>
);

export const IconChevron = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M9 5l7 7-7 7" />
  </svg>
);

export const IconUp = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M12 19V6M6.5 11L12 5.5 17.5 11" />
  </svg>
);

export const IconDown = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M12 5v13M6.5 13l5.5 5.5 5.5-5.5" />
  </svg>
);

export const IconTrash = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10.5 10.5v6M13.5 10.5v6" />
  </svg>
);

export const IconCheck = ({ className }: Props) => (
  <svg {...base} strokeWidth={2.25} className={className}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

export const IconSwap = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M4 8.5h14M14.5 5L18 8.5 14.5 12M20 15.5H6M9.5 12L6 15.5 9.5 19" />
  </svg>
);

export const IconEdit = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M4.5 19.5l1-4L16 5l3 3L8.5 18.5z M13.5 7.5l3 3" />
  </svg>
);

export const IconGrip = ({ className }: Props) => (
  <svg {...base} strokeWidth={2} className={className}>
    <path d="M5 9h14M5 15h14" />
  </svg>
);

export const IconCamera = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M4 8h3.5l1.5-2.5h6L16.5 8H20v11H4z" />
    <circle cx="12" cy="13" r="3.5" />
  </svg>
);

export const IconDice = ({ className }: Props) => (
  <svg {...base} className={className}>
    <rect x="4" y="4" width="16" height="16" rx="3" />
    <path strokeWidth={2.5} d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" />
  </svg>
);

export const IconTimer = ({ className }: Props) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="13.5" r="7" />
    <path d="M12 9.5v4l2.5 1.5M9.5 3.5h5" />
  </svg>
);

export const IconPot = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M5 10h14v6.5a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM2.5 12H5M19 12h2.5M4 10h16M9.5 7c0-1.5 1.5-1.5 1.5-3M13.5 7c0-1.5 1.5-1.5 1.5-3" />
  </svg>
);
