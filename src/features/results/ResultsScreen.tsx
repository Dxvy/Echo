import { lazy, Suspense, useDeferredValue, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandHeader } from '../../components/BrandHeader.tsx';
import { buttonClass } from '../../components/button.ts';
import { Icon } from '../../components/Icon.tsx';
import { useFocusOnMount } from '../../components/useFocusOnMount.ts';
import {
  filterAccounts,
  sortAccounts,
  type SortOrder,
  type WhitelistFilter,
} from '../../core/filter.ts';
import type { Comparison } from '../../core/types.ts';
import { useWhitelistStore } from '../../store/whitelistStore.ts';
import { AccountList } from './AccountList.tsx';
import { CounterTabs } from './CounterTabs.tsx';
import { ResultsToolbar } from './ResultsToolbar.tsx';
import { PANEL_ID, tabId, type ResultTab } from './tabs.ts';

// Loaded on demand: the history code stays out of the initial bundle
const HistoryPanel = lazy(() => import('../history/HistoryPanel.tsx'));

interface ResultsScreenProps {
  comparison: Comparison;
  isDemo: boolean;
  /** Export date (ms) shown in the header; absent for the demo */
  exportedAt?: number | undefined;
  onNewImport: () => void;
}

export function ResultsScreen({ comparison, isDemo, exportedAt, onNewImport }: ResultsScreenProps) {
  const { t, i18n } = useTranslation();
  const [historyOpen, setHistoryOpen] = useState(false);
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const whitelisted = useWhitelistStore((state) => state.usernames);
  const toggleWhitelist = useWhitelistStore((state) => state.toggle);

  // View state lives here, so every new import starts unfiltered: filters only apply on demand
  const [tab, setTab] = useState<ResultTab>('notFollowingBack');
  const [query, setQuery] = useState('');
  const [whitelistFilter, setWhitelistFilter] = useState<WhitelistFilter>('all');
  const [sort, setSort] = useState<SortOrder>('oldest');
  // Keeps typing responsive while thousands of accounts are filtered
  const deferredQuery = useDeferredValue(query);

  const filtered = useMemo(() => {
    const filters = { query: deferredQuery, whitelist: whitelistFilter };
    return {
      notFollowingBack: filterAccounts(comparison.notFollowingBack, filters, whitelisted),
      mutuals: filterAccounts(comparison.mutuals, filters, whitelisted),
      fans: filterAccounts(comparison.fans, filters, whitelisted),
    };
  }, [comparison, deferredQuery, whitelistFilter, whitelisted]);

  const accounts = useMemo(() => sortAccounts(filtered[tab], sort), [filtered, tab, sort]);

  // Counters reflect the active filters
  const counts = {
    notFollowingBack: filtered.notFollowingBack.length,
    mutuals: filtered.mutuals.length,
    fans: filtered.fans.length,
  };

  const hiddenByWhitelist =
    whitelistFilter === 'hide'
      ? filterAccounts(comparison[tab], { query: deferredQuery, whitelist: 'only' }, whitelisted)
          .length
      : 0;

  let emptyMessage = t('results.empty');
  if (deferredQuery.trim()) emptyMessage = t('results.noMatch', { query: deferredQuery.trim() });
  else if (whitelistFilter === 'only') emptyMessage = t('results.emptyWhitelist');

  const newImport = (
    <>
      <Icon name="plus" className="size-5" />
      {t('results.newImport')}
    </>
  );
  const history = (
    <>
      <Icon name="history" className="size-5" />
      {t('results.history')}
    </>
  );
  // The demo is never saved, so it has no history to show
  const canOpenHistory = !isDemo;
  const openHistory = () => {
    setHistoryOpen(true);
  };

  let subtitle: string | undefined;
  if (isDemo) subtitle = t('app.demoData');
  else if (exportedAt !== undefined) {
    const date = new Intl.DateTimeFormat(i18n.language, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    subtitle = t('app.exportOf', { date: date.format(exportedAt) });
  }

  return (
    <>
      <BrandHeader
        {...(subtitle ? { subtitle } : {})}
        actions={
          // Wrapped: the buttons' own display class would override `hidden`
          <div className="hidden gap-3 lg:flex">
            {canOpenHistory ? (
              <button type="button" className={buttonClass('quiet')} onClick={openHistory}>
                {history}
              </button>
            ) : null}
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
          className="mt-4 lg:mt-0 lg:rounded-card lg:border lg:border-border-subtle lg:bg-bg"
        >
          <ResultsToolbar
            query={query}
            onQueryChange={setQuery}
            whitelistFilter={whitelistFilter}
            onWhitelistFilterChange={setWhitelistFilter}
            sort={sort}
            onSortChange={setSort}
          />
          <p aria-live="polite" className="px-1 pb-2 text-muted lg:px-6">
            {t('results.accounts', { count: accounts.length })}
            {hiddenByWhitelist > 0
              ? ` · ${t('results.hiddenByWhitelist', { count: hiddenByWhitelist })}`
              : null}
          </p>
          <div
            aria-hidden="true"
            className="hidden grid-cols-[2.75rem_minmax(0,1fr)_14rem_7rem] gap-3 border-b border-border-subtle bg-surface px-6 py-3 font-bold text-muted lg:grid"
          >
            <span />
            <span>{t('results.columnAccount')}</span>
            <span>{t('results.columnSince')}</span>
            <span className="text-right">{t('results.columnActions')}</span>
          </div>
          {/* A new key per tab resets the virtualizer and its scroll offset */}
          <AccountList
            key={tab}
            accounts={accounts}
            whitelisted={whitelisted}
            onToggleWhitelist={(username) => void toggleWhitelist(username)}
            emptyMessage={emptyMessage}
          />
        </section>
      </main>

      <div className="fixed inset-x-0 bottom-0 flex gap-3 border-t border-border-subtle bg-surface px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        {canOpenHistory ? (
          <button type="button" className={buttonClass('quiet', 'flex-1')} onClick={openHistory}>
            {history}
          </button>
        ) : null}
        <button
          type="button"
          className={buttonClass('quiet', 'flex-1 text-primary')}
          onClick={onNewImport}
        >
          {newImport}
        </button>
      </div>

      <Suspense fallback={null}>
        {historyOpen ? (
          <HistoryPanel
            onClose={() => {
              setHistoryOpen(false);
            }}
          />
        ) : null}
      </Suspense>
    </>
  );
}
