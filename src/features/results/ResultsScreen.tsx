import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandHeader } from '../../components/BrandHeader.tsx';
import { buttonClass } from '../../components/button.ts';
import { Icon } from '../../components/Icon.tsx';
import { useFocusOnMount } from '../../components/useFocusOnMount.ts';
import type { Comparison } from '../../core/types.ts';
import { AccountList } from './AccountList.tsx';
import { CounterTabs } from './CounterTabs.tsx';
import { PANEL_ID, tabId, type ResultTab } from './tabs.ts';

interface ResultsScreenProps {
  comparison: Comparison;
  isDemo: boolean;
  onNewImport: () => void;
}

export function ResultsScreen({ comparison, isDemo, onNewImport }: ResultsScreenProps) {
  const { t } = useTranslation();
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const [tab, setTab] = useState<ResultTab>('notFollowingBack');

  const counts = {
    notFollowingBack: comparison.notFollowingBack.length,
    mutuals: comparison.mutuals.length,
    fans: comparison.fans.length,
  };
  const accounts = comparison[tab];

  const newImport = (
    <>
      <Icon name="plus" className="size-5" />
      {t('results.newImport')}
    </>
  );

  return (
    <>
      <BrandHeader
        {...(isDemo ? { subtitle: t('app.demoData') } : {})}
        actions={
          // Wrapped: the button's own display class would override `hidden`
          <div className="hidden lg:block">
            <button type="button" className={buttonClass('primary')} onClick={onNewImport}>
              {newImport}
            </button>
          </div>
        }
      />

      <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start lg:gap-8 lg:px-8 lg:pb-12">
        <h1 ref={heading} tabIndex={-1} className="sr-only">
          {t('results.title')}
        </h1>

        <CounterTabs counts={counts} active={tab} onChange={setTab} />

        <section
          role="tabpanel"
          id={PANEL_ID}
          aria-labelledby={tabId(tab)}
          className="mt-6 lg:mt-0 lg:overflow-hidden lg:rounded-card lg:border lg:border-border-subtle lg:bg-bg"
        >
          <p className="px-1 pb-2 text-muted lg:px-6 lg:pt-4">
            {t('results.accounts', { count: accounts.length })}
          </p>
          <div
            aria-hidden="true"
            className="hidden grid-cols-[2.75rem_minmax(0,1fr)_14rem_5rem] gap-3 border-b border-border-subtle bg-surface px-6 py-3 font-bold text-muted lg:grid"
          >
            <span />
            <span>{t('results.columnAccount')}</span>
            <span>{t('results.columnSince')}</span>
            <span className="text-right">{t('results.columnActions')}</span>
          </div>
          {/* A new key per tab resets the virtualizer and its scroll offset */}
          <AccountList key={tab} accounts={accounts} />
        </section>
      </main>

      <div className="fixed inset-x-0 bottom-0 border-t border-border-subtle bg-surface px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <button
          type="button"
          className={buttonClass('quiet', 'w-full text-primary')}
          onClick={onNewImport}
        >
          {newImport}
        </button>
      </div>
    </>
  );
}
