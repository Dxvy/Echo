import en from './en.json';
import fr from './fr.json';

interface Tree {
  [key: string]: string | Tree;
}

const keys = (tree: Tree, prefix = ''): string[] =>
  Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? [`${prefix}${key}`] : keys(value, `${prefix}${key}.`),
  );

describe('translations', () => {
  it('has exactly the same keys in French and English', () => {
    expect(keys(en).sort()).toEqual(keys(fr).sort());
  });

  it('has no empty string', () => {
    const values = (tree: Tree): string[] =>
      Object.values(tree).flatMap((v) => (typeof v === 'string' ? [v] : values(v)));
    expect([...values(fr), ...values(en)].every((v) => v.trim().length > 0)).toBe(true);
  });
});
