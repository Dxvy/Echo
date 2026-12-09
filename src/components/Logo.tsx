interface LogoProps {
  className?: string;
  /** Pulses the arcs, e.g. while an analysis runs (disabled by prefers-reduced-motion) */
  animated?: boolean;
}

// A point sending a signal and the echo coming back: dot, two arcs and a dotted outer arc
export function Logo({ className, animated = false }: LogoProps) {
  const pulse = animated ? 'animate-pulse' : undefined;
  return (
    <svg viewBox="3 3 20 26" className={className} aria-hidden="true" focusable="false">
      <circle cx="8" cy="16" r="2.6" fill="currentColor" />
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.4">
        <path d="M11.89 12.11a5.5 5.5 0 0 1 0 7.78" />
        <path
          className={pulse}
          style={animated ? { animationDelay: '150ms' } : undefined}
          d="M14.36 9.64a9 9 0 0 1 0 12.72"
        />
        <path
          className={pulse}
          style={animated ? { animationDelay: '300ms' } : undefined}
          d="M16.03 6.42a12.5 12.5 0 0 1 0 19.16"
          strokeDasharray="0.01 3.4"
        />
      </g>
    </svg>
  );
}
