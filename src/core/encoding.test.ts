// @vitest-environment node
import { fixMojibake } from './encoding.ts';

// Reproduces Meta's bug, like scripts/generate_fixtures.py: UTF-8 bytes read as Latin-1
const toMojibake = (text: string) => String.fromCharCode(...new TextEncoder().encode(text));

describe('fixMojibake', () => {
  it.each(['Léa Martin', 'Chloé', 'José Núñez', 'Zoë 🌸', 'Renée', 'Ærøskøbing', '東京'])(
    'repairs %s',
    (original) => {
      expect(fixMojibake(toMojibake(original))).toBe(original);
    },
  );

  it('repairs the exact strings found in the fixtures', () => {
    expect(fixMojibake('LÃ©a Martin')).toBe('Léa Martin');
    expect(fixMojibake('JosÃ© NÃºÃ±ez')).toBe('José Núñez');
  });

  it.each(['Léa', 'Café crème', 'Zoë 🌸', '東京', 'plain ascii', ''])(
    'leaves already correct text untouched: "%s"',
    (text) => {
      expect(fixMojibake(text)).toBe(text);
    },
  );
});
