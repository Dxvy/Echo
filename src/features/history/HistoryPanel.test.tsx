import 'fake-indexeddb/auto';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createBackup } from '../../core/backup.ts';
import type { Snapshot } from '../../core/types.ts';
import { db } from '../../db/database.ts';
import { clearAllData, saveSnapshot } from '../../db/snapshotRepository.ts';
import { useHistoryStore } from '../../store/historyStore.ts';
import { HistoryPanel } from './HistoryPanel.tsx';

const snapshot = (id: string, month: number, followers: string[]): Snapshot => ({
  id,
  exportedAt: Date.UTC(2026, month - 1, 2, 12),
  createdAt: 0,
  followers: followers.map((username) => ({ username })),
  following: [{ username: 'ben' }],
});

const OCT = snapshot('oct', 10, ['ana', 'ben', 'cleo']);
const NOV = snapshot('nov', 11, ['ana', 'ben', 'dan']);
const DEC = snapshot('dec', 12, ['ben', 'dan', 'eve', 'fay']);

async function renderPanel(snapshots: Snapshot[] = [OCT, NOV, DEC]) {
  for (const s of snapshots) await saveSnapshot(s);
  const onClose = vi.fn();
  render(<HistoryPanel onClose={onClose} />);
  const dialog = await screen.findByRole('dialog', { name: 'Historique' });
  await waitFor(() => {
    expect(within(dialog).queryByText("Chargement de l'historique…")).not.toBeInTheDocument();
  });
  return { dialog, onClose, user: userEvent.setup() };
}

const listedAccounts = (dialog: HTMLElement, title: string | RegExp) => {
  const heading = within(dialog).getByRole('heading', { name: title });
  const list = heading.nextElementSibling;
  return list?.tagName === 'UL'
    ? within(list as HTMLElement)
        .getAllByRole('listitem')
        .map((item) => item.textContent.replace(/^[a-z]/, ''))
    : [];
};

beforeEach(async () => {
  await clearAllData();
  act(() => {
    useHistoryStore.setState({ snapshots: undefined, failed: false });
  });
});

afterAll(() => {
  db.close();
});

describe('HistoryPanel comparison', () => {
  it('compares the two latest exports by default and lists who unfollowed', async () => {
    const { dialog } = await renderPanel();

    expect(within(dialog).getByRole('combobox', { name: 'Avant' })).toHaveDisplayValue(
      '2 nov. 2026',
    );
    expect(within(dialog).getByRole('combobox', { name: 'Après' })).toHaveDisplayValue(
      '2 déc. 2026',
    );
    expect(within(dialog).getByRole('button', { name: /Ne te suivent plus\s*1/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(listedAccounts(dialog, 'Ne te suivent plus (1)')).toEqual(['ana']);
    expect(
      within(dialog).getByText('Un compte supprimé, désactivé ou renommé apparaît aussi ici.'),
    ).toBeInTheDocument();
  });

  it('charts the evolution over every export and shows the reciprocity of the latest', async () => {
    const { dialog } = await renderPanel();
    expect(
      within(dialog).getByRole('heading', { name: 'Évolution sur 3 exports' }),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('img')).toHaveAccessibleName(
      'Du 2 oct. 2026 au 2 déc. 2026 : abonnements de 1 à 1, abonnés de 3 à 4, sens unique de 0 à 0.',
    );
    expect(within(dialog).getByRole('region', { name: 'Taux de réciprocité' })).toHaveTextContent(
      '1 mutuels sur 1 abonnements',
    );
  });

  it('switches to the new followers in one click', async () => {
    const { dialog, user } = await renderPanel();
    await user.click(within(dialog).getByRole('button', { name: /Nouveaux abonnés\s*2/ }));
    expect(listedAccounts(dialog, 'Nouveaux abonnés (2)')).toEqual(['eve', 'fay']);
  });

  it('compares any two exports', async () => {
    const { dialog, user } = await renderPanel();
    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Avant' }), 'oct');
    expect(listedAccounts(dialog, 'Ne te suivent plus (2)')).toEqual(['ana', 'cleo']);

    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Après' }), 'oct');
    expect(within(dialog).getByText('Choisis deux exports différents.')).toBeInTheDocument();
  });

  it('adds the follower count only to tell apart two exports of the same day', async () => {
    const sameDay = { ...DEC, id: 'dec2', followers: [{ username: 'ben' }] };
    const { dialog } = await renderPanel([NOV, DEC, sameDay]);
    const options = within(within(dialog).getByRole('combobox', { name: 'Avant' }))
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(options).toEqual(['2 nov. 2026', '2 déc. 2026 · 4 abonnés', '2 déc. 2026 · 1 abonné']);
  });

  it('says when nobody changed', async () => {
    const { dialog } = await renderPanel([NOV, snapshot('nov2', 12, ['ana', 'ben', 'dan'])]);
    expect(within(dialog).getByText('Personne sur cette période.')).toBeInTheDocument();
  });

  it('explains that comparing needs two exports', async () => {
    const { dialog } = await renderPanel([DEC]);
    expect(
      within(dialog).getByText(/Il faut au moins deux exports pour comparer/),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole('combobox')).not.toBeInTheDocument();
  });
});

describe('HistoryPanel saved exports', () => {
  it('deletes an export after an inline confirmation', async () => {
    const { dialog, user } = await renderPanel();
    await user.click(
      within(dialog).getByRole('button', { name: "Supprimer l'export du 2 oct. 2026" }),
    );

    const confirm = within(dialog).getByRole('button', { name: 'Confirmer la suppression' });
    expect(confirm).toHaveFocus();
    await user.click(confirm);

    await waitFor(async () => {
      expect(await db.snapshots.count()).toBe(2);
    });
    expect(
      within(dialog).queryByRole('button', { name: "Supprimer l'export du 2 oct. 2026" }),
    ).not.toBeInTheDocument();
  });

  it('moves focus to the next export after a deletion, else the previous one', async () => {
    const { dialog, user } = await renderPanel();
    const deleteButton = (date: string) =>
      within(dialog).getByRole('button', { name: `Supprimer l'export du ${date}` });

    // Listed newest first: déc., nov., oct.
    await user.click(deleteButton('2 nov. 2026'));
    await user.click(within(dialog).getByRole('button', { name: 'Confirmer la suppression' }));
    await waitFor(() => {
      expect(deleteButton('2 oct. 2026')).toHaveFocus();
    });

    await user.click(deleteButton('2 oct. 2026'));
    await user.click(within(dialog).getByRole('button', { name: 'Confirmer la suppression' }));
    await waitFor(() => {
      expect(deleteButton('2 déc. 2026')).toHaveFocus();
    });

    await user.click(deleteButton('2 déc. 2026'));
    await user.click(within(dialog).getByRole('button', { name: 'Confirmer la suppression' }));
    await waitFor(() => {
      expect(within(dialog).getByRole('heading', { name: 'Sauvegarde' })).toHaveFocus();
    });
  });

  it('cancels a deletion and returns focus to the delete button', async () => {
    const { dialog, user } = await renderPanel();
    await user.click(
      within(dialog).getByRole('button', { name: "Supprimer l'export du 2 oct. 2026" }),
    );
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));

    expect(
      within(dialog).getByRole('button', { name: "Supprimer l'export du 2 oct. 2026" }),
    ).toHaveFocus();
    expect(await db.snapshots.count()).toBe(3);
  });

  it('clears everything after confirmation', async () => {
    const { dialog, user } = await renderPanel();
    await user.click(within(dialog).getByRole('button', { name: 'Tout effacer' }));
    await user.click(within(dialog).getByRole('button', { name: 'Oui, tout effacer' }));

    await waitFor(async () => {
      expect(await db.snapshots.count()).toBe(0);
    });
  });
});

describe('HistoryPanel backup', () => {
  it('downloads a backup file', async () => {
    const createUrl = vi.spyOn(URL, 'createObjectURL');
    const { dialog, user } = await renderPanel();
    await user.click(within(dialog).getByRole('button', { name: 'Sauvegarder' }));

    expect(await within(dialog).findByText('Sauvegarde téléchargée.')).toBeInTheDocument();
    expect(createUrl).toHaveBeenCalledWith(expect.any(Blob));
    createUrl.mockRestore();
  });

  it('restores a backup file and reports what was added', async () => {
    const { dialog, user } = await renderPanel([DEC]);
    const backup = createBackup([OCT, NOV], [{ username: 'zoe', addedAt: 1 }], 0);

    await user.upload(
      within(dialog).getByTestId('backup-input'),
      new File([JSON.stringify(backup)], 'echo-backup.json', { type: 'application/json' }),
    );

    expect(
      await within(dialog).findByText(
        'Sauvegarde restaurée : 2 exports et 1 comptes de liste blanche ajoutés.',
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('combobox', { name: 'Avant' })).toBeInTheDocument();
  });

  it('explains why a file cannot be restored', async () => {
    const { dialog, user } = await renderPanel([DEC]);
    await user.upload(
      within(dialog).getByTestId('backup-input'),
      new File(['{"hello":1}'], 'notes.json', { type: 'application/json' }),
    );
    expect(
      await within(dialog).findByText("Ce fichier n'est pas une sauvegarde Echo."),
    ).toBeInTheDocument();
  });
});

describe('HistoryPanel dialog', () => {
  it('closes with its button', async () => {
    const { dialog, onClose, user } = await renderPanel();
    await user.click(within(dialog).getByRole('button', { name: "Fermer l'historique" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes when the backdrop is clicked, not when the content is', async () => {
    const { dialog, onClose, user } = await renderPanel();
    await user.click(within(dialog).getByRole('heading', { name: 'Historique' }));
    expect(onClose).not.toHaveBeenCalled();
    await user.click(dialog);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('reports a storage failure', async () => {
    const spy = vi.spyOn(db.snapshots, 'orderBy').mockImplementation(() => {
      throw new Error('blocked');
    });
    const { dialog } = await renderPanel([]);
    expect(
      within(dialog).getByText("Impossible de lire l'historique sur cet appareil."),
    ).toBeInTheDocument();
    spy.mockRestore();
  });
});
