import 'fake-indexeddb/auto';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { downloadFile } from '../../components/download.ts';
import { db } from '../../db/database.ts';
import { isStoragePersisted } from '../../db/persistence.ts';
import { clearAllData, saveSnapshot } from '../../db/snapshotRepository.ts';
import { useHistoryStore } from '../../store/historyStore.ts';
import { useSettingsStore } from '../../store/settingsStore.ts';
import { SettingsPanel } from './SettingsPanel.tsx';

vi.mock('../../components/download.ts', () => ({ downloadFile: vi.fn() }));
vi.mock('../../db/persistence.ts', () => ({ isStoragePersisted: vi.fn() }));

const root = document.documentElement;
const snapshot = (id: string) => ({
  id,
  exportedAt: Number(id),
  createdAt: 0,
  followers: [],
  following: [],
  extras: {},
});

async function renderPanel() {
  const onClose = vi.fn();
  render(<SettingsPanel onClose={onClose} />);
  const dialog = await screen.findByRole('dialog', { name: 'Réglages' });
  await within(dialog).findByText(/exports? enregistrés? sur cet appareil/);
  return { dialog, onClose, user: userEvent.setup() };
}

// A French browser: "follow the browser language" keeps the French copy
const stubBrowser = (persisted: boolean) => {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['fr-FR']);
  vi.mocked(isStoragePersisted).mockResolvedValue(persisted);
};

beforeEach(async () => {
  // Before the reset, which applies the browser language
  stubBrowser(true);
  await clearAllData();
  act(() => {
    useSettingsStore.getState().reset();
    useHistoryStore.setState({ snapshots: undefined, failed: false });
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(() => {
  db.close();
});

describe('SettingsPanel preferences', () => {
  it('changes the theme and the text size at once, as radio buttons', async () => {
    const { dialog, user } = await renderPanel();
    expect(within(dialog).getByRole('radio', { name: 'Système' })).toBeChecked();
    expect(within(dialog).getByRole('radio', { name: 'Normal' })).toBeChecked();

    await user.click(within(dialog).getByRole('radio', { name: 'Contraste élevé' }));
    await user.click(within(dialog).getByRole('radio', { name: 'Très grand' }));

    expect(root.dataset.theme).toBe('contrast');
    expect(root.dataset.textSize).toBe('x-large');
    expect(await db.settings.get('theme')).toEqual({ key: 'theme', value: 'contrast' });
  });

  it('switches the whole interface to English, then back to the browser language', async () => {
    const { dialog, user } = await renderPanel();
    const select = within(dialog).getByRole('combobox', { name: 'Langue' });
    expect(select).toHaveValue('system');

    await user.selectOptions(select, 'en');
    expect(await screen.findByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
    expect(within(dialog).getByRole('option', { name: 'English' })).toHaveAttribute('lang', 'en');

    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Language' }), 'system');
    expect(await db.settings.get('language')).toBeUndefined();
  });
});

describe('SettingsPanel data and about', () => {
  it('counts the saved exports and says the storage is protected', async () => {
    await saveSnapshot(snapshot('1'));
    await saveSnapshot(snapshot('2'));
    const { dialog } = await renderPanel();
    expect(
      within(dialog).getByText(
        "2 exports enregistrés sur cet appareil · stockage protégé contre l'effacement automatique.",
      ),
    ).toBeInTheDocument();
  });

  it('warns when the browser may delete the data', async () => {
    stubBrowser(false);
    const { dialog } = await renderPanel();
    expect(
      await within(dialog).findByText(/le navigateur peut effacer ces données/),
    ).toBeInTheDocument();
  });

  it('backs up, restores and clears from the same place', async () => {
    await saveSnapshot(snapshot('1'));
    act(() => {
      useSettingsStore.setState({ theme: 'dark' });
    });
    const { dialog, user } = await renderPanel();

    await user.click(
      within(dialog).getByRole('button', { name: "Sauvegarder l'historique (.json)" }),
    );
    expect(downloadFile).toHaveBeenCalledWith(
      expect.any(Blob),
      expect.stringMatching(/^echo-backup-/),
    );
    expect(await within(dialog).findByText('Sauvegarde téléchargée.')).toBeInTheDocument();

    await user.upload(within(dialog).getByTestId('backup-input'), new File(['{'], 'x.json'));
    expect(await within(dialog).findByText(/Ce fichier est illisible/)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Tout effacer de cet appareil' }));
    await user.click(within(dialog).getByRole('button', { name: 'Oui, tout effacer' }));
    await waitFor(async () => {
      expect(await db.snapshots.count()).toBe(0);
    });
    expect(useSettingsStore.getState().theme).toBe('system');
  });

  it('shows the version, the license and where the code lives', async () => {
    const { dialog } = await renderPanel();
    expect(within(dialog).getByText(/^Version \d+\.\d+\.\d+ · licence MIT$/)).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Code source sur GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/Dxvy/Echo',
    );
    expect(
      within(dialog).getByRole('link', { name: "Confidentialité : ce qu'Echo lit et ne lit pas" }),
    ).toHaveAttribute('target', '_blank');
  });

  it('closes with its button', async () => {
    const { dialog, onClose, user } = await renderPanel();
    await user.click(within(dialog).getByRole('button', { name: 'Fermer les réglages' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
