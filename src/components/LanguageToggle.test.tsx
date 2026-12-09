import 'fake-indexeddb/auto';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { db } from '../db/database.ts';
import i18n from '../i18n/index.ts';
import { LanguageToggle } from './LanguageToggle.tsx';

afterAll(() => {
  db.close();
});

describe('LanguageToggle', () => {
  it('offers the other language, labelled in that language', async () => {
    render(<LanguageToggle />);
    const button = screen.getByRole('button', { name: /^EN\s*·\s*Switch to English$/ });
    expect(button).toHaveAttribute('lang', 'en');

    await userEvent.setup().click(button);

    expect(i18n.language).toBe('en');
    expect(await db.settings.get('language')).toEqual({ key: 'language', value: 'en' });
    const back = screen.getByRole('button', { name: /^FR\s*·\s*Passer en français$/ });
    expect(back).toHaveAttribute('lang', 'fr');
  });
});
