import { useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon.tsx';
import { PANEL_ID, RESULT_TABS, TAB_STYLE, tabId, type ResultTab } from './tabs.ts';

interface CounterTabsProps {
  counts: Record<ResultTab, number>;
  active: ResultTab;
  onChange: (tab: ResultTab) => void;
}

// The counters are the tabs (ARIA tabs pattern): arrows, Home and End move and select
export function CounterTabs({ counts, active, onChange }: CounterTabsProps) {
  const { t } = useTranslation();
  const buttons = useRef(new Map<ResultTab, HTMLButtonElement>());

  const select = (tab: ResultTab) => {
    onChange(tab);
    buttons.current.get(tab)?.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const index = RESULT_TABS.indexOf(active);
    const last = RESULT_TABS.length - 1;
    const target: Partial<Record<string, number>> = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowDown: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      ArrowUp: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    };
    const next = target[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(RESULT_TABS[next] ?? active);
  };

  return (
    <div
      role="tablist"
      aria-label={t('results.tabsLabel')}
      className="grid grid-cols-3 gap-3 lg:grid-cols-1"
      onKeyDown={onKeyDown}
    >
      {RESULT_TABS.map((tab) => {
        const selected = tab === active;
        const style = TAB_STYLE[tab];
        return (
          <button
            key={tab}
            ref={(node) => {
              if (node) buttons.current.set(tab, node);
              else buttons.current.delete(tab);
            }}
            type="button"
            role="tab"
            id={tabId(tab)}
            aria-selected={selected}
            aria-controls={PANEL_ID}
            tabIndex={selected ? 0 : -1}
            onClick={() => {
              onChange(tab);
            }}
            className={`flex min-h-touch flex-col items-start gap-1 rounded-card border-(length:--border-width) p-3 text-left transition-colors lg:flex-row lg:items-center lg:gap-3 lg:px-5 lg:py-4 ${
              selected ? style.activeCard : 'border-border-subtle bg-bg hover:bg-surface'
            }`}
          >
            <Icon name={style.icon} className={`size-6 shrink-0 ${style.text}`} />
            <span className={`text-3xl font-bold lg:order-last lg:ms-auto ${style.text}`}>
              {t('results.count', { count: counts[tab] })}
            </span>
            <span className={`font-bold ${style.text}`}>{t(`results.tabs.${tab}.label`)}</span>
          </button>
        );
      })}
    </div>
  );
}
