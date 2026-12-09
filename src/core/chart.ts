import type { EvolutionPoint } from './stats.ts';

// Geometry of the evolution chart, kept apart from React so it can be tested on its own.
// The component only draws what this returns.

export type SeriesKey = 'following' | 'followers' | 'notFollowingBack';

/** Drawing order, top of the legend first */
export const SERIES: readonly SeriesKey[] = ['following', 'followers', 'notFollowingBack'];

export interface ChartLayout {
  width: number;
  height: number;
  top: number;
  right: number; // Room for the labels at the end of the lines
  bottom: number; // Room for the dates
  left: number;
}

export interface ChartPoint {
  x: number;
  y: number;
}

export interface ChartLine {
  path: string;
  points: ChartPoint[];
  /** Vertical position of the end label, moved apart from the other labels if needed */
  labelY: number;
}

export interface ChartGeometry {
  lines: Record<SeriesKey, ChartLine>;
  /** Dates shown under the chart: as many as fit without overlapping, always the latest */
  ticks: { x: number; exportedAt: number }[];
  /** Horizontal guides at 0, half and the top of the scale */
  grid: { y: number; value: number }[];
  max: number;
}

interface ChartOptions {
  /** Smallest vertical gap between two end labels */
  minLabelGap?: number;
  /** Smallest horizontal gap between two dates, enough for a short date such as "3 sept." */
  minTickGap?: number;
}

/** Rounds a maximum up to 1, 2 or 5 times a power of ten: 730 -> 1000, 140 -> 200 */
export function niceMax(value: number): number {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const fraction = value / magnitude;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * magnitude;
}

const round = (value: number) => Math.round(value * 10) / 10;

export function buildChart(
  points: readonly EvolutionPoint[],
  layout: ChartLayout,
  { minLabelGap = 16, minTickGap = 56 }: ChartOptions = {},
): ChartGeometry {
  const plotWidth = layout.width - layout.left - layout.right;
  const plotHeight = layout.height - layout.top - layout.bottom;
  const bottom = layout.top + plotHeight;

  // Time on the x axis; exports on the same day (or a single export) are spread evenly
  const first = points[0]?.exportedAt ?? 0;
  const span = (points.at(-1)?.exportedAt ?? 0) - first;
  const xAt = (point: EvolutionPoint, index: number) => {
    if (span > 0) return round(layout.left + ((point.exportedAt - first) / span) * plotWidth);
    if (points.length === 1) return round(layout.left + plotWidth / 2);
    return round(layout.left + (index / (points.length - 1)) * plotWidth);
  };

  // The y axis starts at 0 so that differences are not exaggerated
  const max = niceMax(
    Math.max(0, ...points.flatMap((p) => [p.followers, p.following, p.notFollowingBack])),
  );
  const yAt = (value: number) => round(layout.top + plotHeight * (1 - value / max));

  const lines = {} as Record<SeriesKey, ChartLine>;
  for (const key of SERIES) {
    const linePoints = points.map((point, index) => ({ x: xAt(point, index), y: yAt(point[key]) }));
    lines[key] = {
      points: linePoints,
      path: linePoints
        .map((p, index) => `${index === 0 ? 'M' : 'L'}${String(p.x)} ${String(p.y)}`)
        .join(' '),
      labelY: linePoints.at(-1)?.y ?? bottom,
    };
  }
  spreadLabels(lines, layout.top, bottom, minLabelGap);

  // Exports are placed by date, so two of them can be close: keep a date only if it does not
  // overlap the previous one, and always show the latest (in place of a too-close neighbor)
  const ticks: { x: number; exportedAt: number }[] = [];
  points.forEach((point, index) => {
    const tick = { x: xAt(point, index), exportedAt: point.exportedAt };
    const previous = ticks.at(-1);
    const isLast = index === points.length - 1;
    if (!previous || tick.x - previous.x >= minTickGap) ticks.push(tick);
    else if (isLast && ticks.length > 1) ticks[ticks.length - 1] = tick;
  });

  return {
    lines,
    ticks,
    grid: [max, max / 2, 0].map((value) => ({ y: yAt(value), value })),
    max,
  };
}

// End labels of close lines (followers and following often are) must not overlap:
// push them apart top to bottom, then back up if the last one leaves the chart
function spreadLabels(
  lines: Record<SeriesKey, ChartLine>,
  top: number,
  bottom: number,
  gap: number,
) {
  const ordered = SERIES.map((key) => lines[key]).sort((a, b) => a.labelY - b.labelY);
  let above: ChartLine | undefined;
  for (const line of ordered) {
    if (above) line.labelY = round(Math.max(line.labelY, above.labelY + gap));
    above = line;
  }
  let below: ChartLine | undefined;
  for (const line of ordered.reverse()) {
    const limit = below ? below.labelY - gap : bottom;
    line.labelY = round(Math.max(top, Math.min(line.labelY, limit)));
    below = line;
  }
}
