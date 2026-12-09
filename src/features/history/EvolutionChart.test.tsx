import { render, screen, within } from '@testing-library/react';
import type { EvolutionPoint } from '../../core/stats.ts';
import { EvolutionChart } from './EvolutionChart.tsx';

const points: EvolutionPoint[] = [
  { exportedAt: Date.UTC(2026, 7, 2, 12), followers: 650, following: 700, notFollowingBack: 300 },
  { exportedAt: Date.UTC(2026, 9, 2, 12), followers: 670, following: 715, notFollowingBack: 305 },
  { exportedAt: Date.UTC(2026, 11, 4, 12), followers: 690, following: 730, notFollowingBack: 310 },
];

describe('EvolutionChart', () => {
  it('describes the whole evolution for screen readers', () => {
    render(<EvolutionChart points={points} />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Du 2 août 2026 au 4 déc. 2026 : abonnements de 700 à 730, abonnés de 650 à 690, sens unique de 300 à 310.',
    );
    expect(screen.getByRole('heading', { name: 'Évolution sur 3 exports' })).toBeInTheDocument();
  });

  it('tells the series apart by line style, not only by color', () => {
    const { container } = render(<EvolutionChart points={points} />);
    const dash = (series: string) =>
      container.querySelector(`[data-series="${series}"] path`)?.getAttribute('stroke-dasharray');

    expect(dash('following')).toBeNull();
    expect(dash('followers')).toBe('8 6');
    expect(dash('notFollowingBack')).toBe('0.1 7');
    expect(
      screen.getByText('Ligne pleine : abonnements · tirets : abonnés · points : sens unique'),
    ).toBeInTheDocument();
  });

  it('labels each line at its end and marks every export', () => {
    const { container } = render(<EvolutionChart points={points} />);
    for (const [series, label] of [
      ['following', 'Abonnements'],
      ['followers', 'Abonnés'],
      ['notFollowingBack', 'Sens unique'],
    ] as const) {
      const group = container.querySelector<SVGGElement>(`[data-series="${series}"]`);
      expect(group).not.toBeNull();
      expect(within(group as unknown as HTMLElement).getByText(label)).toBeInTheDocument();
      expect(group?.querySelectorAll('circle')).toHaveLength(3);
    }
  });

  it('shows the export dates under the chart', () => {
    render(<EvolutionChart points={points} />);
    for (const date of ['2 août', '2 oct.', '4 déc.']) {
      expect(screen.getByText(date)).toBeInTheDocument();
    }
  });

  it('draws nothing without data', () => {
    const { container } = render(<EvolutionChart points={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
