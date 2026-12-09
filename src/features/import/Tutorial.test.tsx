import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Tutorial, TutorialSheet } from './Tutorial.tsx';

// One screenshot listed, to check the image slot
vi.mock('./tutorialImages.ts', () => ({
  TUTORIAL_STEPS: [1, 2, 3, 4],
  TUTORIAL_IMAGES: { 3: 'tutorial/step-3.webp' },
}));

describe('Tutorial', () => {
  it('lists the 4 export steps, with the key choices in bold', () => {
    render(<Tutorial />);
    const steps = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(steps).toHaveLength(4);
    expect(steps[0]).toHaveTextContent("Ouvre l'Espace Comptes d'Instagram");
    // Only step 3 has bold words
    const bold = screen
      .getAllByText((_, element) => element?.tagName === 'STRONG')
      .map((element) => element.textContent);
    expect(bold).toEqual(['Followers et following', 'JSON', 'Depuis toujours']);
  });

  it('opens Instagram export page in a new tab', () => {
    render(<Tutorial />);
    const link = screen.getByRole('link', {
      name: "Ouvrir la page d'export Instagram (nouvel onglet)",
    });
    expect(link).toHaveAttribute(
      'href',
      'https://accountscenter.instagram.com/info_and_permissions/dyi/',
    );
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('shows a screenshot only for the steps that have one', () => {
    render(<Tutorial />);
    const image = screen.getByRole('img', {
      name: 'Sélection de « Followers et following » au format JSON',
    });
    // Served from public/, under the site base path
    expect(image.getAttribute('src')).toMatch(/\/tutorial\/step-3\.webp$/);
    expect(screen.getAllByRole('img')).toHaveLength(1);
  });

  it('is open by default on the home screen and can be collapsed', async () => {
    const { container } = render(<Tutorial />);
    const details = container.querySelector('details');
    expect(details).toHaveAttribute('open');

    await userEvent
      .setup()
      .click(screen.getByRole('heading', { name: 'Obtenir ton export en 4 étapes' }));
    expect(details).not.toHaveAttribute('open');
  });

  it('opens in a panel from other screens', async () => {
    const onClose = vi.fn();
    render(<TutorialSheet onClose={onClose} />);
    const dialog = screen.getByRole('dialog', { name: "Tutoriel d'export" });
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(4);

    await userEvent
      .setup()
      .click(within(dialog).getByRole('button', { name: 'Fermer le tutoriel' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
