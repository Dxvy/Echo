import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { buildChart, SERIES, type ChartLayout, type SeriesKey } from '../../core/chart.ts';
import type { EvolutionPoint } from '../../core/stats.ts';

interface EvolutionChartProps {
  points: readonly EvolutionPoint[];
}

// In SVG user units; the chart scales with the panel width (viewBox)
const LAYOUT: ChartLayout = { width: 360, height: 200, top: 12, right: 108, bottom: 28, left: 8 };

// Never color alone (spec 5 bis): each series has its own line style and a direct label
const STYLE: Record<SeriesKey, { stroke: string; fill: string; dash?: string }> = {
  following: { stroke: 'stroke-primary', fill: 'fill-primary' },
  followers: { stroke: 'stroke-mutual', fill: 'fill-mutual', dash: '8 6' },
  notFollowingBack: { stroke: 'stroke-one-way', fill: 'fill-one-way', dash: '0.1 7' },
};

export function EvolutionChart({ points }: EvolutionChartProps) {
  const { t, i18n } = useTranslation();
  const chart = useMemo(() => buildChart(points, LAYOUT), [points]);
  const dayMonth = useMemo(
    () => new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'short' }),
    [i18n.language],
  );
  const fullDate = useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' }),
    [i18n.language],
  );

  const first = points[0];
  const last = points.at(-1);
  if (!first || !last) return null;

  // What the chart shows, for screen readers
  const summary = t('history.chart.summary', {
    from: fullDate.format(first.exportedAt),
    to: fullDate.format(last.exportedAt),
    followingFrom: first.following,
    followingTo: last.following,
    followersFrom: first.followers,
    followersTo: last.followers,
    oneWayFrom: first.notFollowingBack,
    oneWayTo: last.notFollowingBack,
  });

  return (
    <figure className="flex flex-col gap-2">
      <h3 className="text-xl font-bold">{t('history.chart.title', { count: points.length })}</h3>
      <svg
        role="img"
        aria-label={summary}
        viewBox={`0 0 ${String(LAYOUT.width)} ${String(LAYOUT.height)}`}
        className="h-auto w-full overflow-visible"
      >
        {chart.grid.map((line) => (
          <line
            key={line.value}
            x1={LAYOUT.left}
            x2={LAYOUT.width - LAYOUT.right}
            y1={line.y}
            y2={line.y}
            className="stroke-border-subtle"
            strokeWidth={1}
          />
        ))}

        {SERIES.map((key) => {
          const line = chart.lines[key];
          const style = STYLE[key];
          const end = line.points.at(-1);
          return (
            <g key={key} data-series={key}>
              <path
                d={line.path}
                className={style.stroke}
                fill="none"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={style.dash}
              />
              {line.points.map((point) => (
                <circle
                  key={`${String(point.x)}-${String(point.y)}`}
                  cx={point.x}
                  cy={point.y}
                  r={3}
                  className={style.fill}
                />
              ))}
              {end ? (
                <text
                  x={end.x + 10}
                  y={line.labelY}
                  dominantBaseline="middle"
                  className={`${style.fill} text-[13px] font-bold`}
                >
                  {t(`history.chart.${key}`)}
                </text>
              ) : null}
            </g>
          );
        })}

        {chart.ticks.map((tick, index) => (
          <text
            key={tick.exportedAt}
            x={tick.x}
            y={LAYOUT.height - 6}
            textAnchor={index === 0 && chart.ticks.length > 1 ? 'start' : 'middle'}
            className="fill-muted text-[12px]"
          >
            {dayMonth.format(tick.exportedAt)}
          </text>
        ))}
      </svg>
      <figcaption className="text-muted">{t('history.chart.legend')}</figcaption>
    </figure>
  );
}
