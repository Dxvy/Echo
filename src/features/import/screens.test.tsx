import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DropZone } from './DropZone.tsx';
import { ErrorScreen } from './ErrorScreen.tsx';
import { LoadingScreen } from './LoadingScreen.tsx';
import type { ImportErrorInfo } from '../../workers/protocol.ts';

describe('DropZone', () => {
  const file = new File(['{}'], 'export.zip');

  it('highlights while a file is dragged over, and accepts the drop', () => {
    const onFiles = vi.fn();
    render(<DropZone onFiles={onFiles} />);
    const zone = screen.getByTestId('drop-zone');

    fireEvent.dragOver(zone);
    expect(screen.getByText("Lâche le fichier pour lancer l'analyse")).toBeInTheDocument();

    fireEvent.drop(zone, { dataTransfer: { files: [file] } });
    expect(onFiles).toHaveBeenCalledWith([file]);
    expect(screen.getByText('Dépose ton fichier ZIP ici')).toBeInTheDocument();
  });

  it('stops highlighting when the file leaves the zone, not when it moves over a child', () => {
    render(<DropZone onFiles={vi.fn()} />);
    const zone = screen.getByTestId('drop-zone');
    const child = screen.getByRole('button', { name: 'Choisir un fichier' });

    // jsdom has no DragEvent, so relatedTarget must be attached by hand
    const leaveTowards = (target: Element) => {
      const event = createEvent.dragLeave(zone);
      Object.defineProperty(event, 'relatedTarget', { value: target });
      fireEvent(zone, event);
    };

    fireEvent.dragOver(zone);
    leaveTowards(child);
    expect(screen.getByText("Lâche le fichier pour lancer l'analyse")).toBeInTheDocument();

    leaveTowards(document.body);
    expect(screen.getByText('Dépose ton fichier ZIP ici')).toBeInTheDocument();
  });

  it('ignores a drop without files', () => {
    const onFiles = vi.fn();
    render(<DropZone onFiles={onFiles} />);
    fireEvent.drop(screen.getByTestId('drop-zone'), { dataTransfer: { files: [] } });
    expect(onFiles).not.toHaveBeenCalled();
  });

  it('prevents the browser from opening a file dropped next to the zone', () => {
    const { unmount } = render(<DropZone onFiles={vi.fn()} />);
    const drop = createEvent.drop(window);
    fireEvent(window, drop);
    expect(drop.defaultPrevented).toBe(true);

    unmount();
    const later = createEvent.drop(window);
    fireEvent(window, later);
    expect(later.defaultPrevented).toBe(false);
  });
});

describe('LoadingScreen', () => {
  it.each([
    [0, 0, "Ouverture de l'archive"],
    [0.4, 40, 'Lecture des listes'],
    [1, 100, 'Comparaison des listes'],
  ])('at %s shows %s%% and the current step', (progress, percent, step) => {
    render(<LoadingScreen progress={progress} onCancel={vi.fn()} />);
    const bar = screen.getByRole('progressbar', { name: "Progression de l'analyse" });
    expect(bar).toHaveAttribute('aria-valuenow', String(percent));
    expect(screen.getByText(step)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });
});

describe('LoadingScreen while saving', () => {
  it('shows the history being saved once parsing is done', () => {
    render(<LoadingScreen progress={1} saving onCancel={vi.fn()} />);
    expect(screen.getByText("Enregistrement de l'historique")).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  });
});

describe('LoadingScreen cancel', () => {
  it('lets the user stop the analysis', async () => {
    const onCancel = vi.fn();
    render(<LoadingScreen progress={0.4} onCancel={onCancel} />);
    await userEvent.setup().click(screen.getByRole('button', { name: "Annuler l'analyse" }));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('no longer offers to cancel once the export is being saved', () => {
    render(<LoadingScreen progress={1} saving onCancel={vi.fn()} />);
    expect(screen.queryByRole('button', { name: "Annuler l'analyse" })).not.toBeInTheDocument();
  });
});

describe('ErrorScreen', () => {
  const renderError = (error: ImportErrorInfo) =>
    render(<ErrorScreen error={error} onFiles={vi.fn()} onHome={vi.fn()} />);

  it('offers to see the export tutorial again', async () => {
    renderError({ code: 'HTML_EXPORT', missing: [] });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Revoir le tutoriel' }));
    expect(screen.getByRole('dialog', { name: "Tutoriel d'export" })).toBeInTheDocument();
  });

  it('explains an export too large, with its size', () => {
    renderError({
      code: 'TOO_LARGE',
      missing: [],
      file: 'Downloads/instagram-all.zip',
      bytes: 2_400_000_000,
    });
    expect(
      screen.getByRole('heading', { level: 1, name: 'Export trop volumineux' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^« instagram-all\.zip » pèse 2.400 Mo/)).toBeInTheDocument();
    expect(screen.getByText(/cochant seulement « Followers et following »/)).toBeInTheDocument();
  });

  it('explains an analysis that took too long', () => {
    renderError({ code: 'TIMEOUT', missing: [] });
    expect(
      screen.getByRole('heading', { level: 1, name: "L'analyse prend trop de temps" }),
    ).toBeInTheDocument();
  });

  it('names every missing file', () => {
    renderError({ code: 'MISSING_FILE', missing: ['followers', 'following'] });
    expect(
      screen.getByText(/Il manque followers_1\.json et following\.json\./),
    ).toBeInTheDocument();
  });

  it('names the unreadable file without its folders', () => {
    renderError({
      code: 'INVALID_JSON',
      missing: [],
      file: 'instagram-x/connections/followers_1.json',
    });
    expect(
      screen.getByRole('heading', { level: 1, name: 'Fichier illisible' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^followers_1\.json est incomplet/)).toBeInTheDocument();
  });

  it.each([
    ['UNKNOWN_FORMAT', 'Format inconnu'],
    ['UNEXPECTED', 'Une erreur inattendue est survenue'],
  ] as const)('offers to report %s on GitHub', (code, title) => {
    renderError({ code, missing: [] });
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Signale-le sur GitHub' })).toHaveAttribute(
      'href',
      expect.stringContaining('template=broken-export-format.yml'),
    );
  });

  it.each([
    ['EMPTY_ARCHIVE', 'Archive vide'],
    ['UNSUPPORTED_FILE', 'Fichier non reconnu'],
  ] as const)('explains %s without a report link', (code, title) => {
    renderError({ code, missing: [] });
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
