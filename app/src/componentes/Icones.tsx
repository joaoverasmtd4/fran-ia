type Props = { className?: string };

const base = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
} as const;

export function IconeVoltar({ className }: Props) {
  return (
    <svg {...base} className={className}>
      <path d="M15 5l-7 7 7 7" />
    </svg>
  );
}

export function IconeAgenda({ className }: Props) {
  return (
    <svg {...base} className={className}>
      <path d="M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h3M8 17.5h7" />
    </svg>
  );
}

export function IconeClientes({ className }: Props) {
  return (
    <svg {...base} className={className}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 21c.5-4.2 3.6-6.2 7.5-6.2s7 2 7.5 6.2" />
    </svg>
  );
}

export function IconeComandas({ className }: Props) {
  return (
    <svg {...base} className={className}>
      <path d="M5.5 3l2.2 1.5L10 3l2 1.5L14 3l2.3 1.5L18.5 3v18H5.5zM8.5 9.5h7M8.5 13h7M8.5 16.5h4" />
    </svg>
  );
}

export function IconeCaixa({ className }: Props) {
  return (
    <svg {...base} className={className}>
      <path d="M3 14h18v6H3zM5 14l1.5-5h11l1.5 5M9 9V4h6v5M10.5 17h3" />
    </svg>
  );
}

export function IconeMais({ className }: Props) {
  return (
    <svg {...base} className={className}>
      <path d="M4 6.5h16M4 12h16M4 17.5h16" />
    </svg>
  );
}
