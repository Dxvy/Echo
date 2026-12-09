import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon.tsx';
import type { SortOrder, WhitelistFilter } from '../../core/filter.ts';

interface ResultsToolbarProps {
  query: string;
  onQueryChange: (query: string) => void;
  whitelistFilter: WhitelistFilter;
  onWhitelistFilterChange: (filter: WhitelistFilter) => void;
  sort: SortOrder;
  onSortChange: (sort: SortOrder) => void;
  /** The sticky bar, measured to keep the keyboard focus visible below it */
  ref?: Ref<HTMLDivElement>;
}

// One click cycles through the three states, starting from "show everything"
const NEXT_FILTER: Record<WhitelistFilter, WhitelistFilter> = {
  all: 'hide',
  hide: 'only',
  only: 'all',
};
const SORT_ORDERS: readonly SortOrder[] = ['oldest', 'newest', 'alphabetical'];

const CHIP =
  'inline-flex min-h-touch items-center gap-2 rounded-full border-(length:--border-width) px-4 font-bold transition-colors';

export function ResultsToolbar({
  query,
  onQueryChange,
  whitelistFilter,
  onWhitelistFilterChange,
  sort,
  onSortChange,
  ref,
}: ResultsToolbarProps) {
  const { t } = useTranslation();
  const filterActive = whitelistFilter !== 'all';

  return (
    // Sticky: the search stays visible while scrolling through long lists
    <div
      ref={ref}
      className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center gap-3 bg-bg px-4 py-3 lg:mx-0 lg:rounded-t-card lg:px-6 lg:pt-4"
    >
      <label className="relative min-w-0 grow basis-full lg:basis-0">
        <span className="sr-only">{t('results.search.label')}</span>
        <Icon
          name="search"
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => {
            onQueryChange(event.target.value);
          }}
          placeholder={t('results.search.placeholder')}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
          className="min-h-touch w-full rounded-control border-(length:--border-width) border-border bg-bg py-2 pr-4 pl-12 text-base placeholder:text-muted"
        />
      </label>

      <button
        type="button"
        onClick={() => {
          onWhitelistFilterChange(NEXT_FILTER[whitelistFilter]);
        }}
        className={`${CHIP} ${
          filterActive
            ? 'border-primary bg-primary-tint text-primary'
            : 'border-border-subtle bg-bg hover:bg-surface'
        }`}
      >
        <Icon name="star" className="size-5" filled={whitelistFilter === 'only'} />
        {t(`whitelist.filter.${whitelistFilter}`)}
      </button>

      <label className="relative">
        <span className="sr-only">{t('results.sort.label')}</span>
        <Icon
          name="sort"
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2"
        />
        <select
          value={sort}
          onChange={(event) => {
            onSortChange(event.target.value as SortOrder);
          }}
          className={`${CHIP} appearance-none border-border-subtle bg-bg pl-11 hover:bg-surface`}
        >
          {SORT_ORDERS.map((order) => (
            <option key={order} value={order}>
              {t(`results.sort.${order}`)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
