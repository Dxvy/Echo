import { render, screen } from '@testing-library/react';
import { ReciprocityCard } from './ReciprocityCard.tsx';

const accounts = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ username: `u${String(i)}` }));

describe('ReciprocityCard', () => {
  it('shows the share of followed accounts that follow back', () => {
    render(
      <ReciprocityCard
        comparison={{
          mutuals: accounts(420),
          notFollowingBack: accounts(310),
          fans: accounts(270),
        }}
      />,
    );
    const card = screen.getByRole('region', { name: 'Taux de réciprocité' });
    // 420 / 730 = 57.5 %, rounded to 58 % as in the mockup
    expect(card).toHaveTextContent(/58\s%/);
    expect(card).toHaveTextContent('420 mutuels sur 730 abonnements');
  });

  it('is hidden when nobody is followed', () => {
    const { container } = render(
      <ReciprocityCard comparison={{ mutuals: [], notFollowingBack: [], fans: accounts(2) }} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
