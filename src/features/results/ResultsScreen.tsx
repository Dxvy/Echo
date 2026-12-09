import { lazy, useDeferredValue, useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { BrandHeader } from '../../components/BrandHeader.tsx';
import { buttonClass } from '../../components/button.ts';
import { downloadFile } from '../../components/download.ts';
import { Icon, type IconName } from '../../components/Icon.tsx';
import { LazyBoundary } from '../../components/LazyBoundary.tsx';
import { ReciprocityCard } from '../../components/ReciprocityCard.tsx';
import { SettingsButton } from '../../components/SettingsButton.tsx';
import { useStickyScrollPadding } from '../../components/useStickyScrollPadding.ts';
import { useFocusOnMount } from '../../components/useFocusOnMount.ts';
import {
  filterAccounts,
  sortAccounts,
  type SortOrder,
  type WhitelistFilter,
} from '../../core/filter.ts';
import { backupFileName, createBackup } from '../../core/backup.ts';
import { csvFileName, toCsv } from '../../core/csv.ts';
import { daysSince, isStale } from '../../core/settings.ts';
import type { Comparison, Snapshot } from '../../core/types.ts';
import { useWhitelistStore } from '../../store/whitelistStore.ts';
import { TutorialSheet } from '../import/Tutorial.tsx';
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
  /** Saving to the history failed: this export only lives in memory */
  unsaved?: Snapshot | undefined;
  onNewImport: () => void;
}

export function ResultsScreen({
  comparison,
  isDemo,
  exportedAt,
  unsaved,
  onNewImport,
}: ResultsScreenProps) {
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

  const [csvMessage, setCsvMessage] = useState('');
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const { top: toolbarRef, bottom: actionBarRef } = useStickyScrollPadding<
    HTMLDivElement,
    HTMLElement
  >();

  // The storage failed, so the backup is built from memory: this export and the whitelist
  const backupUnsaved = () => {
    if (!unsaved) return;
    const now = Date.now();
    const whitelist = [...whitelisted].map((username) => ({ username, addedAt: now }));
    const backup = createBackup([unsaved], whitelist, now);
    downloadFile(
      new Blob([JSON.stringify(backup)], { type: 'application/json' }),
      backupFileName(now),
    );
  };
  // Read once: the banner does not need to update while the screen is open
  const [now] = useState(() => Date.now());
  // Older than 30 days: suggest a new export (never for the demo)
  const staleDays =
    !isDemo && exportedAt !== undefined && isStale(exportedAt, now)
      ? daysSince(exportedAt, now)
      : undefined;
  // Exactly what is on screen: current tab, search, whitelist filter and sort order
  const exportCsv = () => {
    const blob = new Blob([toCsv(accounts)], { type: 'text/csv;charset=utf-8' });
    downloadFile(blob, csvFileName(tab, exportedAt ?? Date.now()));
    setCsvMessage(t('results.csvDone', { count: accounts.length }));
  };

  // The demo is never saved, so it has no history to show
  const actions: {
    key: string;
    icon: IconName;
    label: string;
    onClick: () => void;
    primary?: boolean;
  }[] = [
    ...(isDemo
      ? []
      : [
          {
            key: 'history',
            icon: 'history' as const,
            label: t('results.history'),
            onClick: () => {
              setHistoryOpen(true);
            },
          },
        ]),
    { key: 'csv', icon: 'download', label: t('results.exportCsv'), onClick: exportCsv },
    {
      key: 'new',
      icon: 'plus',
      label: t('results.newImport'),
      onClick: onNewImport,
      primary: true,
    },
  ];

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
          <div className="flex gap-3">
            {/* Wrapped: the buttons' own display class would override `hidden` */}
            <div className="hidden gap-3 lg:flex">
              {actions.map((action) => (
                <button
                  key={action.key}
                  type="button"
                  className={buttonClass(action.primary ? 'primary' : 'quiet')}
                  onClick={action.onClick}
                >
                  <Icon name={action.icon} className="size-5" />
                  {action.label}
                </button>
              ))}
            </div>
            <SettingsButton />
          </div>
        }
      />

      <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start lg:gap-8 lg:px-8 lg:pb-12">
        <h1 ref={heading} tabIndex={-1} className="sr-only">
          {t('results.title')}
        </h1>

        {unsaved ? (
          <div
            role="status"
            className="mb-4 flex flex-col gap-3 rounded-card border-(length:--border-width) border-one-way bg-one-way-tint p-4 sm:flex-row sm:items-center lg:col-span-2 lg:mb-0"
          >
            <div className="flex grow items-start gap-3">
              <Icon name="warning" className="mt-0.5 size-6 shrink-0 text-one-way" />
              <p>{t('results.saveFailed')}</p>
            </div>
            <button
              type="button"
              className={buttonClass('quiet', 'shrink-0 border-one-way text-one-way')}
              onClick={backupUnsaved}
            >
              <Icon name="download" className="size-5" />
              {t('results.saveFailedAction')}
            </button>
          </div>
        ) : null}

        {staleDays !== undefined ? (
          <div className="mb-4 flex flex-col gap-3 rounded-card border-(length:--border-width) border-one-way bg-one-way-tint p-4 sm:flex-row sm:items-center lg:col-span-2 lg:mb-0">
            <div className="flex grow items-start gap-3">
              <Icon name="clock" className="mt-0.5 size-6 shrink-0 text-one-way" />
              <p>
                <Trans
                  i18nKey="results.stale"
                  count={staleDays}
                  components={{ strong: <strong /> }}
                />
              </p>
            </div>
            <button
              type="button"
              className={buttonClass('quiet', 'shrink-0 border-one-way text-one-way')}
              onClick={() => {
                setTutorialOpen(true);
              }}
            >
              {t('results.staleAction')}
            </button>
          </div>
        ) : null}

        <div className="flex flex-col gap-4">
          <CounterTabs counts={counts} active={tab} onChange={setTab} />
          {/* Computed on the whole export, not the filtered view */}
          <ReciprocityCard comparison={comparison} className="hidden lg:flex" />
        </div>

        <section
          role="tabpanel"
          id={PANEL_ID}
          aria-labelledby={tabId(tab)}
          className="mt-4 lg:mt-0 lg:rounded-card lg:border lg:border-border-subtle lg:bg-bg"
        >
          <ResultsToolbar
            ref={toolbarRef}
            query={query}
            onQueryChange={setQuery}
            whitelistFilter={whitelistFilter}
            onWhitelistFilterChange={setWhitelistFilter}
            sort={sort}
            onSortChange={setSort}
          />
          <p aria-live="polite" className="px-1 pb-2 text-muted lg:px-6">
            {hiddenByWhitelist > 0
              ? t('results.summaryWithHidden', {
                  accounts: t('results.accounts', { count: accounts.length }),
                  hidden: t('results.hiddenByWhitelist', { count: hiddenByWhitelist }),
                })
              : t('results.accounts', { count: accounts.length })}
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

      {/* Mobile action bar: icon above the label, as in the mockups. Above the sticky search
          bar (z-10), which would otherwise cover it on short screens */}
      <nav
        ref={actionBarRef}
        aria-label={t('results.actions')}
        className={`fixed inset-x-0 bottom-0 z-20 grid border-t border-border-subtle bg-surface px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] lg:hidden ${
          actions.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
        }`}
      >
        {actions.map((action) => (
          <button
            key={action.key}
            type="button"
            onClick={action.onClick}
            className={`flex min-h-touch flex-col items-center justify-center gap-1 rounded-control px-1 py-2 text-sm font-bold hover:bg-bg ${
              action.primary ? 'text-primary' : ''
            }`}
          >
            <Icon name={action.icon} />
            {action.label}
          </button>
        ))}
      </nav>
      <p role="status" className="sr-only">
        {csvMessage}
      </p>

      {tutorialOpen ? (
        <TutorialSheet
          onClose={() => {
            setTutorialOpen(false);
          }}
        />
      ) : null}
      <LazyBoundary>
        {historyOpen ? (
          <HistoryPanel
            onClose={() => {
              setHistoryOpen(false);
            }}
          />
        ) : null}
      </LazyBoundary>
    </>
  );
}
