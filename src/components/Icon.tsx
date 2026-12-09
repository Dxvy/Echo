// Inline stroke icons (24 x 24). Always decorative: the text next to them carries the meaning.
const PATHS = {
  upload: ['M12 15V4', 'm7 9 5-5 5 5', 'M5 15v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4'],
  lock: [
    'M7 11h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z',
    'M8 11V8a4 4 0 0 1 8 0v3',
  ],
  external: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5'],
  // State icons with distinct shapes (spec 5 bis): outgoing, double and incoming arrows
  oneWay: ['M7 17 17 7', 'M8 7h9v9'],
  mutual: ['M4 8h15', 'm15 4 4 4-4 4', 'M20 16H5', 'm9 12-4 4 4 4'],
  fan: ['M17 7 7 17', 'M16 17H7V8'],
  warning: ['M12 3 2 20h20L12 3z', 'M12 10v4', 'M12 17v.01'],
  plus: ['M12 5v14', 'M5 12h14'],
  chevron: ['m6 9 6 6 6-6'],
  settings: [
    'M4 7h8',
    'M16 7h4',
    'M14 5v4',
    'M4 12h2',
    'M10 12h10',
    'M8 10v4',
    'M4 17h10',
    'M18 17h2',
    'M16 15v4',
  ],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7v5l3 2'],
  trash: ['M4 7h16', 'M10 11v6', 'M14 11v6', 'M6 7l1 13h10l1-13', 'M9 7V4h6v3'],
  download: ['M12 4v11', 'm7 10 5 5 5-5', 'M5 20h14'],
  minus: ['M5 12h14'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  history: ['M3 12a9 9 0 1 0 3-6.7', 'M3 4v4h4', 'M12 8v4l3 2'],
  search: ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'm20 20-4-4'],
  star: ['M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z'],
  sort: ['M7 4v16', 'm3 16 4 4 4-4', 'M13 6h8', 'M13 12h6', 'M13 18h4'],
} as const;

export type IconName = keyof typeof PATHS;

interface IconProps {
  name: IconName;
  className?: string;
  /** Fills the shape, e.g. a star once the account is whitelisted */
  filled?: boolean;
}

export function Icon({ name, className = 'size-6', filled = false }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
