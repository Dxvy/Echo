// A real IndexedDB in memory: imports are saved and reopened like in the browser
import 'fake-indexeddb/auto';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { App } from './App.tsx';
import i18n from './i18n/index.ts';
import { createBackup } from './core/backup.ts';
import { parseExport } from './core/parser.ts';
import type { Snapshot } from './core/types.ts';
import { clearAllData, saveSnapshot } from './db/snapshotRepository.ts';
import { useImportStore } from './store/importStore.ts';
import { toErrorInfo } from './workers/runParse.ts';

// jsdom has no Worker: run the real parser on the main thread instead
vi.mock('./workers/parseInWorker.ts', () => ({
  parseInWorker: async (files: File[]) => {
    try {
      return { ok: true, data: await parseExport(files) };
    } catch (error) {
      return { ok: false, error: toErrorInfo(error) };
    }
  },
}));

const zip = (name: string) =>
  new File(
    [readFileSync(join(import.meta.dirname, '../tests/fixtures/zips', `${name}.zip`))],
    `${name}.zip`,
    {
      type: 'application/zip',
    },
  );

const HOME_TITLE = 'Qui ne te suit pas en retour ?';

async function upload(name: string) {
  const user = userEvent.setup();
  render(<App />);
  await user.upload(screen.getByTestId('file-input'), zip(name));
  return user;
}

const saved: Snapshot = {
  id: 'dec',
  exportedAt: Date.UTC(2026, 11, 4, 12),
  createdAt: 0,
  followers: [{ username: 'ana' }],
  following: [{ username: 'ana' }, { username: 'ben' }],
};

beforeEach(async () => {
  await clearAllData();
  act(() => {
    useImportStore.getState().reset();
  });
});

describe('App', () => {
  it('starts on the home screen with the drop zone and the demo', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: HOME_TITLE })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Choisir un fichier' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Essayer avec des données de démo' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir le code source' })).toHaveAttribute(
      'href',
      'https://github.com/Dxvy/Echo',
    );
  });

  it('imports a ZIP and shows the three counters, one-way first', async () => {
    await upload('nominal');

    const tabs = await screen.findAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['4Sens unique', '6Mutuels', '3Fans']);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { level: 1, name: "Résultats de l'analyse" })).toHaveFocus();
    expect(
      screen.getByText('Analyse terminée : 4 en sens unique, 6 mutuels, 3 fans.'),
    ).toHaveAttribute('role', 'status');
  });

  it('lists accounts with their date and a profile link opening in a new tab', async () => {
    await upload('nominal');

    const panel = await screen.findByRole('tabpanel');
    expect(within(panel).getByText('4 comptes')).toBeInTheDocument();
    const items = within(panel).getAllByRole('listitem');
    expect(items).toHaveLength(4);
    expect(items[0]).toHaveAttribute('aria-setsize', '4');

    const [link] = within(panel).getAllByRole('link', {
      name: /Ouvrir le profil de notback_\d{3} sur Instagram/,
    });
    expect(link).toHaveAttribute(
      'href',
      expect.stringMatching(/^https:\/\/www\.instagram\.com\/notback_\d{3}$/),
    );
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(within(panel).getAllByText('Suivi depuis novembre 2023').length).toBeGreaterThan(0);
  });

  it('switches tabs with a click and with the keyboard', async () => {
    const user = await upload('nominal');
    const [oneWay, mutuals, fans] = (await screen.findAllByRole('tab')) as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ];

    await user.click(fans);
    expect(fans).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('3Fans');
    expect(screen.getByText('3 comptes')).toBeInTheDocument();

    await user.keyboard('{ArrowRight}');
    expect(oneWay).toHaveFocus();
    expect(oneWay).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{ArrowLeft}');
    expect(fans).toHaveFocus();
    await user.keyboard('{Home}');
    expect(oneWay).toHaveFocus();
    await user.keyboard('{End}');
    expect(fans).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(mutuals).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowDown}');
    expect(fans).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('a');
    expect(fans).toHaveAttribute('aria-selected', 'true');
    expect(oneWay).toHaveAttribute('tabindex', '-1');
  });

  it('says so when a category is empty', async () => {
    const user = await upload('english-labels');
    await user.click(await screen.findByRole('tab', { name: '0Fans' }));
    expect(screen.getByText('0 compte')).toBeInTheDocument();
    expect(screen.getByText('Aucun compte dans cette catégorie.')).toBeInTheDocument();
  });

  it('explains how to fix an HTML export, then goes back home', async () => {
    const user = await upload('html-export');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Export au format HTML' }),
    ).toHaveFocus();
    expect(screen.getByRole('heading', { name: 'Pour corriger' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.queryByRole('link', { name: 'Signale-le sur GitHub' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: "Retour à l'accueil" }));
    expect(screen.getByRole('heading', { level: 1, name: HOME_TITLE })).toBeInTheDocument();
  });

  it('lets the user pick another file right from the error screen', async () => {
    const user = await upload('missing-following');
    expect(await screen.findByText(/Il manque following\.json\./)).toBeInTheDocument();

    await user.upload(screen.getByTestId('file-input'), zip('nominal'));
    expect(await screen.findAllByRole('tab')).toHaveLength(3);
  });

  it('opens the demo and returns home with a new import', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Essayer avec des données de démo' }));

    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      '310Sens unique',
      '420Mutuels',
      '270Fans',
    ]);
    expect(screen.getByText('Données de démo')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')[0]).toHaveAttribute('aria-setsize', '310');

    await user.click(
      within(screen.getByRole('banner')).getByRole('button', { name: 'Nouvel import' }),
    );
    expect(screen.getByRole('heading', { level: 1, name: HOME_TITLE })).toBeInTheDocument();
  });

  it('shows the loading screen while the worker runs', () => {
    act(() => {
      useImportStore.setState({ phase: { status: 'loading', progress: 0.5, saving: false } });
    });
    render(<App />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');
    expect(screen.getByRole('status')).toHaveTextContent('Analyse en cours…');
  });

  it('shows nothing while starting, then reopens the latest saved export', async () => {
    await saveSnapshot(saved);
    act(() => {
      useImportStore.setState({ phase: { status: 'starting' } });
    });
    render(<App />);
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();

    await act(() => useImportStore.getState().start());
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      '1Sens unique',
      '1Mutuels',
      '0Fans',
    ]);
    expect(screen.getByText('Export du 4 déc. 2026')).toBeInTheDocument();
  });

  it('saves each import and shows its export date', async () => {
    await upload('nominal');
    expect(await screen.findByText(/^Export du \d{1,2} nov\. 2023$/)).toBeInTheDocument();
  });

  it('opens the history panel from the results without leaving them', async () => {
    const user = await upload('nominal');
    await user.click(
      within(await screen.findByRole('banner')).getByRole('button', { name: 'Historique' }),
    );

    const dialog = await screen.findByRole('dialog', { name: 'Historique' });
    expect(await within(dialog).findByText(/Il faut au moins deux exports/)).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(3);

    await user.click(within(dialog).getByRole('button', { name: "Fermer l'historique" }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('has no history in the demo, which is never saved', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Essayer avec des données de démo' }));
    expect(screen.queryByRole('button', { name: 'Historique' })).not.toBeInTheDocument();
  });

  it('restores a backup from the home screen and opens the latest export', async () => {
    const user = userEvent.setup();
    render(<App />);
    const backup = createBackup([saved], [], 0);
    await user.upload(
      screen.getByTestId('backup-input'),
      new File([JSON.stringify(backup)], 'echo-backup.json', { type: 'application/json' }),
    );
    expect(await screen.findByText('Export du 4 déc. 2026')).toBeInTheDocument();
  });

  it('explains on the home screen why a backup cannot be restored', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.upload(
      screen.getByTestId('backup-input'),
      new File(['not json'], 'echo-backup.json', { type: 'application/json' }),
    );
    expect(await screen.findByText(/Ce fichier est illisible/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: HOME_TITLE })).toBeInTheDocument();
  });

  it('recognizes an Echo backup dropped as an export and offers to restore it', async () => {
    const user = userEvent.setup();
    render(<App />);
    const backup = new File(
      [JSON.stringify(createBackup([saved], [], 0))],
      'echo-backup-2026-12-09.json',
      {
        type: 'application/json',
      },
    );
    fireEvent.drop(screen.getByTestId('drop-zone'), { dataTransfer: { files: [backup] } });

    const title = await screen.findByRole('heading', { name: 'Sauvegarde Echo détectée' });
    expect(title).toHaveFocus();
    expect(
      screen.getByText(
        /« echo-backup-2026-12-09\.json » est une sauvegarde Echo, pas un export Instagram/,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('drop-zone')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Restaurer la sauvegarde' }));
    expect(await screen.findByText('Export du 4 déc. 2026')).toBeInTheDocument();
  });

  it('goes back to the drop zone when the restore proposal is cancelled', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.upload(
      screen.getByTestId('file-input'),
      new File(['{"format":"echo-backup","version":1}'], 'echo-backup.json', {
        type: 'application/json',
      }),
    );
    await user.click(await screen.findByRole('button', { name: 'Annuler' }));
    expect(screen.getByTestId('drop-zone')).toBeInTheDocument();
  });

  it('explains why a detected backup cannot be restored, and keeps the proposal', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.upload(
      screen.getByTestId('file-input'),
      new File(['{"format":"echo-backup","version":1,"snapshots":"nope"}'], 'echo-backup.json', {
        type: 'application/json',
      }),
    );
    await user.click(await screen.findByRole('button', { name: 'Restaurer la sauvegarde' }));
    expect(
      await screen.findByText("Cette sauvegarde est abîmée : rien n'a été restauré."),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sauvegarde Echo détectée' })).toBeInTheDocument();
  });

  it('places the restore link right under the demo button', () => {
    render(<App />);
    const demo = screen.getByRole('button', { name: 'Essayer avec des données de démo' });
    const restore = screen.getByRole('button', { name: 'Restaurer une sauvegarde Echo' });
    expect(demo.nextElementSibling).toBe(restore);
  });

  it('focuses the home heading when coming back from the results, not on a fresh visit', async () => {
    // A fresh visit: the home screen right after start-up
    act(() => {
      useImportStore.setState({ phase: { status: 'idle' } });
    });
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: HOME_TITLE })).not.toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Essayer avec des données de démo' }));
    await user.click(
      within(screen.getByRole('banner')).getByRole('button', { name: 'Nouvel import' }),
    );
    expect(screen.getByRole('heading', { level: 1, name: HOME_TITLE })).toHaveFocus();
  });

  it('translates the page title and description with the interface', async () => {
    expect(document.title).toBe('Echo · Qui ne te suit pas en retour ?');
    await act(() => i18n.changeLanguage('en'));
    expect(document.title).toBe("Echo · Who doesn't follow you back?");
  });
});
