import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon.tsx';
import { profileUrl } from '../../core/profile.ts';
import type { Account } from '../../core/types.ts';

interface AccountListProps {
  accounts: readonly Account[];
  whitelisted: ReadonlySet<string>;
  onToggleWhitelist: (username: string) => void;
  /** Shown instead of the list when it is empty (no account, no match, empty whitelist) */
  emptyMessage: string;
}

// Rows are 4.5rem tall; this is only the first guess, each row is then measured
const ESTIMATED_ROW_HEIGHT = 72;

// Virtualized on the page scroll: smooth with thousands of accounts, natural on mobile
export function AccountList({
  accounts,
  whitelisted,
  onToggleWhitelist,
  emptyMessage,
}: AccountListProps) {
  const { t, i18n } = useTranslation();
  const [scrollMargin, setScrollMargin] = useState(0);

  // The list starts below the counters: the virtualizer needs that offset
  const listRef = useCallback((node: HTMLUListElement | null) => {
    if (node) setScrollMargin(node.getBoundingClientRect().top + window.scrollY);
  }, []);

  const virtualizer = useWindowVirtualizer({
    count: accounts.length,
    estimateSize: () => ESTIMATED_ROW_HEIGHT,
    overscan: 8,
    scrollMargin,
  });

  const [longDate, shortDate] = useMemo(
    () => [
      new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric' }),
      new Intl.DateTimeFormat(i18n.language, { month: 'short', year: 'numeric' }),
    ],
    [i18n.language],
  );

  if (accounts.length === 0) {
    return <p className="px-4 py-8 text-center text-muted lg:px-6">{emptyMessage}</p>;
  }

  return (
    <ul
      ref={listRef}
      className="relative"
      style={{ height: `${String(virtualizer.getTotalSize())}px` }}
    >
      {virtualizer.getVirtualItems().map((item) => {
        const account = accounts[item.index];
        if (!account) return null;
        const date =
          account.timestamp === undefined ? undefined : new Date(account.timestamp * 1000);
        const isWhitelisted = whitelisted.has(account.username);

        return (
          <li
            key={account.username}
            ref={virtualizer.measureElement}
            data-index={item.index}
            aria-setsize={accounts.length}
            aria-posinset={item.index + 1}
            className="absolute inset-x-0 top-0 grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-border-subtle py-3 lg:grid-cols-[2.75rem_minmax(0,1fr)_14rem_7rem] lg:px-6"
            style={{ transform: `translateY(${String(item.start - scrollMargin)}px)` }}
          >
            <span
              aria-hidden="true"
              className="flex size-11 items-center justify-center rounded-full bg-fan-tint font-bold text-muted uppercase"
            >
              {account.username.charAt(0)}
            </span>

            <span className="flex min-w-0 flex-col">
              <span className="truncate font-bold">{account.username}</span>
              <span className="text-sm text-muted lg:hidden">
                {date
                  ? t('results.followedSince', { date: longDate.format(date) })
                  : t('results.unknownDate')}
              </span>
            </span>

            <span className="hidden text-muted lg:block">
              {date ? shortDate.format(date) : t('results.unknownDate')}
            </span>

            <span className="flex justify-self-end gap-1">
              <button
                type="button"
                aria-pressed={isWhitelisted}
                aria-label={t('whitelist.toggle', { username: account.username })}
                onClick={() => {
                  onToggleWhitelist(account.username);
                }}
                className={`flex size-touch items-center justify-center rounded-control hover:bg-surface ${
                  isWhitelisted ? 'text-primary' : 'text-muted'
                }`}
              >
                <Icon name="star" filled={isWhitelisted} />
              </button>
              <a
                href={profileUrl(account.username)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t('results.openProfile', { username: account.username })}
                className="flex size-touch items-center justify-center rounded-control text-primary hover:bg-primary-tint"
              >
                <Icon name="external" />
              </a>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
