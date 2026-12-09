// @vitest-environment node
import { buildChart, niceMax, type ChartLayout } from './chart.ts';
import type { EvolutionPoint } from './stats.ts';

// Plot area: x from 20 to 220, y from 10 (top) to 110 (bottom)
const layout: ChartLayout = { width: 320, height: 140, top: 10, right: 100, bottom: 30, left: 20 };

const point = (
  exportedAt: number,
  followers: number,
  following: number,
  notFollowingBack: number,
): EvolutionPoint => ({
  exportedAt,
  followers,
  following,
  notFollowingBack,
});

describe('niceMax', () => {
  it.each([
    [730, 1000],
    [140, 200],
    [450, 500],
    [10, 10],
    [1, 1],
    [0.3, 0.5],
    [0, 1],
  ])('rounds %s up to %s', (value, expected) => {
    expect(niceMax(value)).toBe(expected);
  });
});

describe('buildChart', () => {
  const points = [point(0, 50, 100, 50), point(50, 75, 100, 25), point(100, 100, 100, 0)];
  const chart = buildChart(points, layout);

  it('places exports along the time axis and values on a scale starting at 0', () => {
    expect(chart.max).toBe(100);
    expect(chart.lines.following.points).toEqual([
      { x: 20, y: 10 },
      { x: 120, y: 10 },
      { x: 220, y: 10 },
    ]);
    expect(chart.lines.followers.points.map((p) => p.y)).toEqual([60, 35, 10]);
    expect(chart.lines.notFollowingBack.points.map((p) => p.y)).toEqual([60, 85, 110]);
  });

  it('builds one SVG path per series', () => {
    expect(chart.lines.followers.path).toBe('M20 60 L120 35 L220 10');
  });

  it('spaces exports by their real dates', () => {
    const uneven = buildChart([point(0, 1, 1, 1), point(25, 1, 1, 1), point(100, 1, 1, 1)], layout);
    expect(uneven.lines.followers.points.map((p) => p.x)).toEqual([20, 70, 220]);
  });

  it('spreads exports of the same date evenly, and centers a single one', () => {
    const sameDay = buildChart([point(5, 1, 1, 1), point(5, 2, 2, 2), point(5, 3, 3, 3)], layout);
    expect(sameDay.lines.following.points.map((p) => p.x)).toEqual([20, 120, 220]);
    expect(buildChart([point(5, 1, 1, 1)], layout).lines.following.points).toEqual([
      { x: 120, y: 10 },
    ]);
  });

  it('draws guides at 0, half and the top of the scale', () => {
    expect(chart.grid).toEqual([
      { y: 10, value: 100 },
      { y: 60, value: 50 },
      { y: 110, value: 0 },
    ]);
  });

  it('moves end labels apart when lines end close together', () => {
    // followers and following both end at the top: labels at least 16 apart, inside the chart
    const ys = [chart.lines.following.labelY, chart.lines.followers.labelY].sort((a, b) => a - b);
    expect(ys[0]).toBe(10);
    expect((ys[1] ?? 0) - (ys[0] ?? 0)).toBeGreaterThanOrEqual(16);
    expect(chart.lines.notFollowingBack.labelY).toBe(110);
  });

  it('keeps labels inside the chart when lines end at the bottom', () => {
    const low = buildChart([point(0, 10, 10, 10), point(1, 0, 0, 0)], layout);
    const ys = [
      low.lines.following.labelY,
      low.lines.followers.labelY,
      low.lines.notFollowingBack.labelY,
    ].sort((a, b) => a - b);
    expect(ys).toEqual([78, 94, 110]);
  });

  it('shows every date that fits, without overlaps, and always the latest', () => {
    expect(chart.ticks).toEqual([
      { x: 20, exportedAt: 0 },
      { x: 120, exportedAt: 50 },
      { x: 220, exportedAt: 100 },
    ]);
    const many = buildChart(
      Array.from({ length: 12 }, (_, i) => point(i, i, i, i)),
      layout,
    );
    // 12 exports 18 units apart: one date out of 4 fits (56 units), the last one replaces 8
    expect(many.ticks.map((t) => t.exportedAt)).toEqual([0, 4, 11]);
  });

  it('skips a date too close to the previous one (exports a few days apart)', () => {
    // Months 0, 1, 3, 5 on a 200-unit axis: 0 and 1 are 40 units apart
    const close = buildChart(
      [point(0, 1, 1, 1), point(1, 1, 1, 1), point(3, 1, 1, 1), point(5, 1, 1, 1)],
      layout,
    );
    expect(close.ticks.map((t) => t.exportedAt)).toEqual([0, 3, 5]);
  });

  it('copes with an empty chart and all-zero values', () => {
    const empty = buildChart([], layout);
    expect(empty.lines.following).toMatchObject({ path: '', points: [] });
    expect(empty.ticks).toEqual([]);
    expect(buildChart([point(0, 0, 0, 0)], layout).max).toBe(1);
  });
});
