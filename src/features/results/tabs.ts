import type { IconName } from '../../components/Icon.tsx';
import type { Comparison } from '../../core/types.ts';

export type ResultTab = keyof Comparison;

// Display order of the counters; "one-way" is the default view (0 clicks from the results)
export const RESULT_TABS: readonly ResultTab[] = ['notFollowingBack', 'mutuals', 'fans'];

// Each state always has three cues: a color, an icon with its own shape, and a text label
export const TAB_STYLE: Record<ResultTab, { icon: IconName; text: string; activeCard: string }> = {
  notFollowingBack: {
    icon: 'oneWay',
    text: 'text-one-way',
    activeCard: 'border-one-way bg-one-way-tint',
  },
  mutuals: { icon: 'mutual', text: 'text-mutual', activeCard: 'border-mutual bg-mutual-tint' },
  fans: { icon: 'fan', text: 'text-fan', activeCard: 'border-fan bg-fan-tint' },
};

export const tabId = (tab: ResultTab) => `results-tab-${tab}`;
export const PANEL_ID = 'results-panel';
