import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { buttonClass } from '../../components/button.ts';
import { ConfirmButton } from '../../components/ConfirmButton.tsx';
import { downloadFile } from '../../components/download.ts';
import { FilePickerButton } from '../../components/FilePickerButton.tsx';
import { Icon } from '../../components/Icon.tsx';
import { ReciprocityCard } from '../../components/ReciprocityCard.tsx';
import { compare } from '../../core/compare.ts';
import { diffSnapshots } from '../../core/diff.ts';
import { profileUrl } from '../../core/profile.ts';
import { evolution } from '../../core/stats.ts';
import type { Account, Snapshot } from '../../core/types.ts';
import { useHistoryStore } from '../../store/historyStore.ts';
import { EvolutionChart } from './EvolutionChart.tsx';

interface HistoryPanelProps {
  onClose: () => void;
}

type DiffView = 'lost' | 'new';

const TITLE_ID = 'history-title';

// Opens over the results without leaving them (native modal dialog: focus trap, Escape closes).
// Loaded on demand with React.lazy: none of this code is in the initial bundle.
export function HistoryPanel({ onClose }: HistoryPanelProps) {
  const { t, i18n } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const { snapshots, failed, load, remove, clearAll, createBackupFile, restore } =
    useHistoryStore();

  const [beforeId, setBeforeId] = useState<string>();
  const [afterId, setAfterId] = useState<string>();
  const [view, setView] = useState<DiffView>('lost');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    void load();
    return () => {
      element?.close();
    };
  }, [load]);

  const dateFormat = useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' }),
    [i18n.language],
  );
  const formatDate = (snapshot: Snapshot) => dateFormat.format(snapshot.exportedAt);

  // Just the date, as in the mockup; the follower count only tells apart two exports of one day
  const optionLabel = (snapshot: Snapshot) => {
    const date = formatDate(snapshot);
    const sameDay = (snapshots ?? []).filter((other) => formatDate(other) === date).length > 1;
    return sameDay ? t('history.snapshotOption', { date, count: snapshot.followers.length }) : date;
  };

  // The two latest exports by default; a deleted selection falls back to them
  const list = useMemo(() => snapshots ?? [], [snapshots]);
  const after = list.find((s) => s.id === afterId) ?? list.at(-1);
  const before = list.find((s) => s.id === beforeId) ?? list.at(-2);
  const diff = useMemo(
    () => (before && after && before !== after ? diffSnapshots(before, after) : undefined),
    [before, after],
  );

  const close = () => {
    dialog.current?.close();
  };

  const backup = async () => {
    const { name, blob } = await createBackupFile();
    downloadFile(blob, name);
    setMessage(t('history.backupDone'));
  };

  const restoreFrom = async (file: File) => {
    const outcome = await restore(file);
    setMessage(
      outcome.ok
        ? t('history.restoreDone', { ...outcome.restored })
        : t(`history.restoreError.${outcome.code}`),
    );
  };

  const shown = view === 'lost' ? diff?.lostFollowers : diff?.newFollowers;
  const points = useMemo(() => evolution(list), [list]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={TITLE_ID}
      onClose={onClose}
      // A click on the backdrop (the dialog element itself, outside its content) closes it
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[1.5rem] bg-bg p-0 text-text backdrop:bg-black/60 lg:mt-0 lg:ml-auto lg:h-dvh lg:max-h-none lg:w-[32rem] lg:rounded-none"
    >
      <div className="flex flex-col gap-6 px-4 pt-4 pb-8 lg:px-6">
        <div className="flex items-center justify-between gap-4">
          <h2 id={TITLE_ID} className="text-3xl font-bold">
            {t('history.title')}
          </h2>
          <button
            type="button"
            aria-label={t('history.close')}
            onClick={close}
            className="flex size-touch items-center justify-center rounded-control bg-surface hover:bg-fan-tint"
          >
            <Icon name="close" />
          </button>
        </div>

        {snapshots === undefined ? <p className="text-muted">{t('history.loading')}</p> : null}
        {failed ? <p className="text-muted">{t('history.storageError')}</p> : null}

        {snapshots !== undefined && list.length < 2 ? (
          <p className="rounded-card bg-surface p-4">{t('history.needTwo')}</p>
        ) : null}

        {list.length >= 2 ? (
          <section className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <SnapshotSelect
                label={t('history.before')}
                snapshots={list}
                value={before?.id}
                onChange={setBeforeId}
                format={optionLabel}
              />
              <SnapshotSelect
                label={t('history.after')}
                snapshots={list}
                value={after?.id}
                onChange={setAfterId}
                format={optionLabel}
              />
            </div>

            {diff ? (
              <div className="grid grid-cols-2 gap-3">
                <DiffCard
                  icon="plus"
                  label={t('history.newFollowers')}
                  count={diff.newFollowers.length}
                  pressed={view === 'new'}
                  tone="mutual"
                  onClick={() => {
                    setView('new');
                  }}
                />
                <DiffCard
                  icon="minus"
                  label={t('history.lostFollowers')}
                  count={diff.lostFollowers.length}
                  pressed={view === 'lost'}
                  tone="one-way"
                  onClick={() => {
                    setView('lost');
                  }}
                />
              </div>
            ) : null}

            <EvolutionChart points={points} />
            {after ? (
              <ReciprocityCard comparison={compare(after.followers, after.following)} />
            ) : null}

            {diff ? (
              <>
                <h3 className="text-xl font-bold">
                  {view === 'lost'
                    ? t('history.lostTitle', { count: diff.lostFollowers.length })
                    : t('history.newTitle', { count: diff.newFollowers.length })}
                </h3>
                <DiffList accounts={shown ?? []} emptyMessage={t('history.nobody')} />
                {view === 'lost' ? <p className="text-muted">{t('history.lostNote')}</p> : null}
              </>
            ) : (
              <p className="text-muted">{t('history.sameSnapshot')}</p>
            )}
          </section>
        ) : null}

        <section className="flex flex-col gap-3">
          <h3 className="text-xl font-bold">{t('history.backupTitle')}</h3>
          <p className="text-muted">{t('history.backupHint')}</p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              className={buttonClass('secondary')}
              onClick={() => void backup()}
            >
              {t('history.backup')}
            </button>
            <FilePickerButton
              variant="secondary"
              accept=".json,application/json"
              multiple={false}
              inputTestId="backup-input"
              onFiles={([file]) => {
                if (file) void restoreFrom(file);
              }}
            >
              {t('history.restore')}
            </FilePickerButton>
          </div>
          <p role="status" className="min-h-6 font-bold">
            {message}
          </p>
        </section>

        {list.length > 0 ? (
          <section className="flex flex-col gap-3">
            <h3 className="text-xl font-bold">{t('history.saved')}</h3>
            <ul className="flex flex-col">
              {[...list].reverse().map((snapshot) => (
                <li
                  key={snapshot.id}
                  className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle py-3"
                >
                  <span className="flex flex-col">
                    <span className="font-bold">{formatDate(snapshot)}</span>
                    <span className="text-sm text-muted">
                      {t('history.savedItem', {
                        followers: snapshot.followers.length,
                        following: snapshot.following.length,
                      })}
                    </span>
                  </span>
                  <ConfirmButton
                    label={t('history.deleteLabel', { date: formatDate(snapshot) })}
                    confirmLabel={t('history.confirmDelete')}
                    cancelLabel={t('history.cancel')}
                    onConfirm={() => void remove(snapshot.id)}
                  >
                    {t('history.delete')}
                  </ConfirmButton>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="flex flex-col gap-3">
          <h3 className="text-xl font-bold">{t('history.dangerTitle')}</h3>
          <p className="text-muted">{t('history.clearAllHint')}</p>
          <ConfirmButton
            confirmLabel={t('history.confirmClear')}
            cancelLabel={t('history.cancel')}
            onConfirm={() => void clearAll()}
            className="self-start"
          >
            {t('history.clearAll')}
          </ConfirmButton>
        </section>
      </div>
    </dialog>
  );
}

// React.lazy expects a default export
export default HistoryPanel;

interface SnapshotSelectProps {
  label: string;
  snapshots: readonly Snapshot[];
  value: string | undefined;
  onChange: (id: string) => void;
  format: (snapshot: Snapshot) => string;
}

function SnapshotSelect({ label, snapshots, value, onChange, format }: SnapshotSelectProps) {
  return (
    <label className="flex min-w-0 flex-col gap-1 font-bold">
      {label}
      <select
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className="min-h-touch w-full rounded-control border-(length:--border-width) border-border bg-bg px-3 font-normal"
      >
        {snapshots.map((snapshot) => (
          <option key={snapshot.id} value={snapshot.id}>
            {format(snapshot)}
          </option>
        ))}
      </select>
    </label>
  );
}

interface DiffCardProps {
  icon: 'plus' | 'minus';
  label: string;
  count: number;
  pressed: boolean;
  tone: 'mutual' | 'one-way';
  onClick: () => void;
}

const TONES = {
  mutual: { text: 'text-mutual', tint: 'bg-mutual-tint', border: 'border-mutual' },
  'one-way': { text: 'text-one-way', tint: 'bg-one-way-tint', border: 'border-one-way' },
} as const;

// Picks which list is shown below; the color is always paired with an icon and a label
function DiffCard({ icon, label, count, pressed, tone, onClick }: DiffCardProps) {
  const style = TONES[tone];
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`flex flex-col items-start gap-2 rounded-card border-(length:--border-width) p-4 text-left ${style.tint} ${
        pressed ? style.border : 'border-transparent'
      }`}
    >
      <span className={`flex items-start gap-2 font-bold ${style.text}`}>
        <Icon name={icon} className="mt-0.5 size-5 shrink-0" />
        {label}
      </span>
      <span className="text-3xl font-bold">{count}</span>
    </button>
  );
}

function DiffList({
  accounts,
  emptyMessage,
}: {
  accounts: readonly Account[];
  emptyMessage: string;
}) {
  const { t } = useTranslation();
  if (accounts.length === 0) return <p className="text-muted">{emptyMessage}</p>;
  return (
    <ul className="flex flex-col">
      {accounts.map((account) => (
        <li
          key={account.username}
          className="grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-border-subtle py-2"
        >
          <span
            aria-hidden="true"
            className="flex size-11 items-center justify-center rounded-full bg-fan-tint font-bold text-muted uppercase"
          >
            {account.username.charAt(0)}
          </span>
          <span className="truncate font-bold">{account.username}</span>
          <a
            href={profileUrl(account.username)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('results.openProfile', { username: account.username })}
            className="flex size-touch items-center justify-center rounded-control text-primary hover:bg-primary-tint"
          >
            <Icon name="external" />
          </a>
        </li>
      ))}
    </ul>
  );
}
