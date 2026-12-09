import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { lazy } from 'react';
import { reloadApp, useUpdateStore } from '../store/updateStore.ts';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import { LazyBoundary } from './LazyBoundary.tsx';
import { CrashScreen, UpdateBanner } from './UpdateBanner.tsx';

const reload = vi.fn();

beforeEach(() => {
  act(() => {
    useUpdateStore.setState({ needRefresh: false, chunkFailed: false, applyUpdate: undefined });
  });
  reload.mockClear();
  // location.reload cannot be spied on directly: a stand-in location with its own reload
  const location = Object.create(window.location) as Location;
  Object.defineProperty(location, 'reload', { value: reload });
  vi.spyOn(window, 'location', 'get').mockReturnValue(location);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function Boom(): never {
  throw new Error('render failure');
}

describe('ErrorBoundary', () => {
  it('shows its fallback instead of a blank page, and reports the error', () => {
    const onError = vi.fn();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <ErrorBoundary fallback={<p>fallback</p>} onError={onError}>
        <Boom />
      </ErrorBoundary>,
    );
    expect(screen.getByText('fallback')).toBeInTheDocument();
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'render failure' }));
  });
});

describe('LazyBoundary', () => {
  it('keeps the screen and asks for a reload when a lazy file cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const Missing = lazy(() =>
      Promise.reject(new TypeError('Failed to fetch dynamically imported module')),
    );
    render(
      <>
        <p>results stay here</p>
        <LazyBoundary>
          <Missing />
        </LazyBoundary>
        <UpdateBanner />
      </>,
    );

    expect(
      await screen.findByText(
        "Une nouvelle version d'Echo est disponible. Tes résultats sont conservés : recharge la page pour continuer.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('results stay here')).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();
  });
});

describe('UpdateBanner', () => {
  it('stays hidden while there is nothing to update', () => {
    const { container } = render(<UpdateBanner />);
    expect(container).toBeEmptyDOMElement();
  });

  it('offers a new version, applied only when the user agrees', async () => {
    const applyUpdate = vi.fn();
    act(() => {
      useUpdateStore.getState().offerUpdate(applyUpdate);
    });
    render(<UpdateBanner />);
    const user = userEvent.setup();

    expect(screen.getByText("Nouvelle version d'Echo disponible.")).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Plus tard' }));
    expect(screen.queryByText("Nouvelle version d'Echo disponible.")).not.toBeInTheDocument();
    expect(applyUpdate).not.toHaveBeenCalled();

    act(() => {
      useUpdateStore.getState().offerUpdate(applyUpdate);
    });
    await user.click(screen.getByRole('button', { name: 'Mettre à jour' }));
    expect(applyUpdate).toHaveBeenCalledOnce();
  });

  it('reloads the page after a missing file when no update is waiting', async () => {
    act(() => {
      useUpdateStore.getState().reportChunkFailure();
    });
    render(<UpdateBanner />);
    expect(screen.queryByRole('button', { name: 'Plus tard' })).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Recharger' }));
    expect(reload).toHaveBeenCalledOnce();
  });
});

describe('CrashScreen', () => {
  it('reassures about saved data and offers a reload', async () => {
    render(<CrashScreen />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Tes exports enregistrés restent sur cet appareil',
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Recharger' }));
    expect(reload).toHaveBeenCalledOnce();
  });

  it('goes through the waiting service worker when there is one', () => {
    const applyUpdate = vi.fn();
    useUpdateStore.getState().offerUpdate(applyUpdate);
    reloadApp();
    expect(applyUpdate).toHaveBeenCalledOnce();
    expect(reload).not.toHaveBeenCalled();
  });
});
