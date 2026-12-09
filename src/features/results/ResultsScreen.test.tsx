import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Comparison } from '../../core/types.ts';
import { downloadFile } from '../../components/download.ts';
import { addToWhitelist, removeFromWhitelist } from '../../db/whitelistRepository.ts';
import { useWhitelistStore } from '../../store/whitelistStore.ts';
import { ResultsScreen } from './ResultsScreen.tsx';

vi.mock('../../components/download.ts', () => ({ downloadFile: vi.fn() }));

vi.mock('../../db/whitelistRepository.ts', () => ({
  loadWhitelist: vi.fn(() => Promise.resolve([])),
  addToWhitelist: vi.fn(() => Promise.resolve()),
  removeFromWhitelist: vi.fn(() => Promise.resolve()),
}));

const comparison: Comparison = {
  notFollowingBack: [
    { username: 'zoe', timestamp: 1_700_000_000 },
    { username: 'ana', timestamp: 1_600_000_000 },
    { username: 'max', timestamp: 1_650_000_000 },
    { username: 'anouk' },
  ],
  mutuals: [{ username: 'ben', timestamp: 1_500_000_000 }],
  fans: [
    { username: 'cleo', timestamp: 1_400_000_000 },
    { username: 'anabelle', timestamp: 1_450_000_000 },
  ],
};

// Usernames, not the single-letter avatar initials
const rows = () =>
  within(screen.getByRole('tabpanel'))
    .queryAllByRole('listitem')
    .map((row) => within(row).getByText(/^[a-z]{2,}$/).textContent);

const tabTexts = () => screen.getAllByRole('tab').map((tab) => tab.textContent);

function renderResults(whitelisted: string[] = []) {
  act(() => {
    useWhitelistStore.setState({ usernames: new Set(whitelisted) });
  });
  render(<ResultsScreen comparison={comparison} isDemo={false} onNewImport={vi.fn()} />);
  return userEvent.setup();
}

beforeEach(() => {
  vi.mocked(addToWhitelist).mockClear();
  vi.mocked(removeFromWhitelist).mockClear();
});

describe('ResultsScreen search', () => {
  it('filters the list and the counters as you type, whatever the case or @', async () => {
    const user = renderResults();
    await user.type(screen.getByRole('searchbox', { name: 'Rechercher un compte' }), '@AN');

    expect(rows()).toEqual(['ana', 'anouk']);
    expect(tabTexts()).toEqual(['2Sens unique', '0Mutuels', '1Fans']);
    expect(screen.getByText('2 comptes')).toBeInTheDocument();
  });

  it('says when nothing matches', async () => {
    const user = renderResults();
    await user.type(screen.getByRole('searchbox'), 'xyz');
    expect(screen.getByText('Aucun compte ne correspond à « xyz ».')).toBeInTheDocument();
  });
});

describe('ResultsScreen sorting', () => {
  it('shows the oldest relationships first by default, undated accounts last', () => {
    renderResults();
    expect(screen.getByRole('combobox', { name: 'Trier les comptes' })).toHaveValue('oldest');
    expect(rows()).toEqual(['ana', 'max', 'zoe', 'anouk']);
  });

  it('sorts by newest first or alphabetically', async () => {
    const user = renderResults();
    const select = screen.getByRole('combobox', { name: 'Trier les comptes' });

    await user.selectOptions(select, 'Plus récents');
    expect(rows()).toEqual(['zoe', 'max', 'ana', 'anouk']);

    await user.selectOptions(select, 'De A à Z');
    expect(rows()).toEqual(['ana', 'anouk', 'max', 'zoe']);
  });
});

describe('ResultsScreen whitelist', () => {
  it('stars and unstars an account in one click', async () => {
    const user = renderResults();
    const star = screen.getByRole('button', { name: 'Mettre ana en liste blanche' });
    expect(star).toHaveAttribute('aria-pressed', 'false');

    await user.click(star);
    expect(star).toHaveAttribute('aria-pressed', 'true');
    expect(addToWhitelist).toHaveBeenCalledWith('ana');

    await user.click(star);
    expect(star).toHaveAttribute('aria-pressed', 'false');
    expect(removeFromWhitelist).toHaveBeenCalledWith('ana');
  });

  it('never filters whitelisted accounts until the user asks', () => {
    renderResults(['ana', 'zoe']);
    expect(
      screen.getByRole('button', { name: 'Liste blanche : tout afficher' }),
    ).toBeInTheDocument();
    expect(rows()).toEqual(['ana', 'max', 'zoe', 'anouk']);
    expect(tabTexts()).toEqual(['4Sens unique', '1Mutuels', '2Fans']);
  });

  it('cycles through show all, hidden and only, updating counters', async () => {
    const user = renderResults(['ana', 'zoe', 'cleo']);

    await user.click(screen.getByRole('button', { name: 'Liste blanche : tout afficher' }));
    expect(rows()).toEqual(['max', 'anouk']);
    expect(tabTexts()).toEqual(['2Sens unique', '1Mutuels', '1Fans']);
    expect(screen.getByText('2 comptes · 2 masqués par la liste blanche')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Liste blanche : masquée' }));
    expect(rows()).toEqual(['ana', 'zoe']);
    expect(tabTexts()).toEqual(['2Sens unique', '0Mutuels', '1Fans']);

    await user.click(screen.getByRole('tab', { name: /Mutuels/ }));
    expect(
      screen.getByText("Aucun compte de cette catégorie n'est dans ta liste blanche."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Liste blanche : seule' }));
    expect(
      screen.getByRole('button', { name: 'Liste blanche : tout afficher' }),
    ).toBeInTheDocument();
    expect(rows()).toEqual(['ben']);
  });

  it('moves focus to the next star, else the previous one, else the empty message', async () => {
    const user = renderResults();
    const starOf = (username: string) =>
      screen.getByRole('button', { name: `Mettre ${username} en liste blanche` });
    await user.click(screen.getByRole('button', { name: 'Liste blanche : tout afficher' }));

    // Rows: ana, max, zoe, anouk. Starring max hides it: zoe moves up to its place
    await user.click(starOf('max'));
    expect(starOf('zoe')).toHaveFocus();

    // Last row: no next one, so the previous row gets the focus
    await user.click(starOf('anouk'));
    expect(starOf('zoe')).toHaveFocus();

    await user.click(starOf('zoe'));
    expect(starOf('ana')).toHaveFocus();

    await user.click(starOf('ana'));
    expect(screen.getByText('Aucun compte dans cette catégorie.')).toHaveFocus();
  });

  it('applies the same focus rule when unstarring in "only" mode', async () => {
    const user = renderResults(['ana', 'zoe']);
    await user.click(screen.getByRole('button', { name: 'Liste blanche : tout afficher' }));
    await user.click(screen.getByRole('button', { name: 'Liste blanche : masquée' }));

    await user.click(screen.getByRole('button', { name: 'Mettre ana en liste blanche' }));
    expect(screen.getByRole('button', { name: 'Mettre zoe en liste blanche' })).toHaveFocus();
  });

  it('keeps focus on the star when its row stays listed', async () => {
    const user = renderResults();
    const star = screen.getByRole('button', { name: 'Mettre max en liste blanche' });
    await user.click(star);
    expect(star).toHaveFocus();
    expect(star).toHaveAttribute('aria-pressed', 'true');
  });

  it('removes a starred account from view at once while hidden', async () => {
    const user = renderResults();
    await user.click(screen.getByRole('button', { name: 'Liste blanche : tout afficher' }));
    await user.click(screen.getByRole('button', { name: 'Mettre max en liste blanche' }));

    expect(rows()).toEqual(['ana', 'zoe', 'anouk']);
    expect(screen.getByText('3 comptes · 1 masqué par la liste blanche')).toBeInTheDocument();
  });
});

describe('ResultsScreen CSV export', () => {
  const lastDownload = async () => {
    const call = vi.mocked(downloadFile).mock.calls.at(-1);
    expect(call).toBeDefined();
    const [blob, name] = call ?? [new Blob(), ''];
    // Blob.text() decodes UTF-8 and drops the byte order mark: read the raw bytes for it
    const head = [...new Uint8Array(await blob.slice(0, 3).arrayBuffer())];
    return { name, type: blob.type, head, text: await blob.text() };
  };

  beforeEach(() => {
    vi.mocked(downloadFile).mockClear();
  });

  it('exports exactly the current view: tab, search, whitelist filter and sort', async () => {
    const user = renderResults(['zoe']);
    await user.type(screen.getByRole('searchbox'), 'o');
    await user.click(screen.getByRole('button', { name: 'Liste blanche : tout afficher' }));
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Trier les comptes' }),
      'De A à Z',
    );
    await user.click(
      within(screen.getByRole('banner')).getByRole('button', { name: 'Exporter CSV' }),
    );

    const csv = await lastDownload();
    expect(csv.type).toBe('text/csv;charset=utf-8');
    expect(csv.head).toEqual([0xef, 0xbb, 0xbf]);
    expect(csv.name).toMatch(/^echo-not-following-back-\d{4}-\d{2}-\d{2}\.csv$/);
    // "anouk" (no date) is the only account matching "o" once zoe is hidden
    expect(csv.text.split('\r\n')).toEqual([
      'username,profile_url,followed_since',
      'anouk,https://www.instagram.com/anouk,',
      '',
    ]);
    expect(screen.getByText('Fichier CSV téléchargé : 1 compte.')).toBeInTheDocument();
  });

  it('names the file after the export date and the open tab', async () => {
    act(() => {
      useWhitelistStore.setState({ usernames: new Set() });
    });
    render(
      <ResultsScreen
        comparison={comparison}
        isDemo={false}
        exportedAt={Date.UTC(2026, 11, 4, 12)}
        onNewImport={vi.fn()}
      />,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: /Fans/ }));
    await user.click(
      within(screen.getByRole('banner')).getByRole('button', { name: 'Exporter CSV' }),
    );

    const csv = await lastDownload();
    expect(csv.name).toBe('echo-fans-2026-12-04.csv');
    expect(csv.text).toContain('cleo,https://www.instagram.com/cleo,2014-05-13');
  });
});

describe('ResultsScreen reciprocity', () => {
  it('shows the rate of the whole export, whatever the filters', async () => {
    const user = renderResults();
    await user.type(screen.getByRole('searchbox'), 'zoe');
    // 1 mutual out of 5 accounts followed
    expect(screen.getByRole('region', { name: 'Taux de réciprocité' })).toHaveTextContent(
      '1 mutuels sur 5 abonnements',
    );
  });
});

describe('ResultsScreen stale export banner', () => {
  const day = 86_400_000;
  const renderWith = (props: { exportedAt?: number; isDemo?: boolean }) => {
    act(() => {
      useWhitelistStore.setState({ usernames: new Set() });
    });
    render(
      <ResultsScreen
        comparison={comparison}
        isDemo={props.isDemo ?? false}
        exportedAt={props.exportedAt}
        onNewImport={vi.fn()}
      />,
    );
  };

  it('suggests a new export when the shown one is older than 30 days', async () => {
    renderWith({ exportedAt: Date.now() - 34 * day - 1000 });
    expect(
      screen.getByText(
        (_, element) =>
          element?.tagName === 'P' &&
          element.textContent ===
            "Ton dernier export date de 34 jours. Refais-en un pour voir qui s'est désabonné depuis.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('34 jours').tagName).toBe('STRONG');

    await userEvent.setup().click(screen.getByRole('button', { name: 'Voir le tutoriel' }));
    expect(screen.getByRole('dialog', { name: "Tutoriel d'export" })).toBeInTheDocument();
  });

  it('stays hidden for a recent export, an undated one and the demo', () => {
    renderWith({ exportedAt: Date.now() - 10 * day });
    renderWith({});
    renderWith({ exportedAt: Date.now() - 400 * day, isDemo: true });
    expect(screen.queryByRole('button', { name: 'Voir le tutoriel' })).not.toBeInTheDocument();
  });
});

describe('ResultsScreen when the history could not be saved', () => {
  it('says what to do and downloads a backup built from memory', async () => {
    vi.mocked(downloadFile).mockClear();
    act(() => {
      useWhitelistStore.setState({ usernames: new Set(['zoe']) });
    });
    const unsaved = {
      id: 'mem',
      exportedAt: Date.now(),
      createdAt: Date.now(),
      followers: [{ username: 'ben' }],
      following: [{ username: 'zoe' }, { username: 'ben' }],
    };
    render(
      <ResultsScreen
        comparison={comparison}
        isDemo={false}
        exportedAt={unsaved.exportedAt}
        unsaved={unsaved}
        onNewImport={vi.fn()}
      />,
    );

    expect(
      screen
        .getByText(/L'historique n'a pas pu être enregistré sur cet appareil/)
        .closest('[role="status"]'),
    ).not.toBeNull();
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Télécharger une sauvegarde' }));

    const [blob, name] = vi.mocked(downloadFile).mock.calls.at(-1) ?? [new Blob(), ''];
    expect(name).toMatch(/^echo-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const backup = JSON.parse(await blob.text()) as {
      snapshots: unknown[];
      whitelist: { username: string }[];
    };
    expect(backup.snapshots).toEqual([unsaved]);
    expect(backup.whitelist.map((entry) => entry.username)).toEqual(['zoe']);
  });
});
