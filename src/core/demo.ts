import type { Account, ParsedExport } from './types.ts';

// Built-in demo export: generated locally and deterministically, so the demo needs neither a
// network request nor a bundled file. The split matches the fixture demo and the mockups.
export const DEMO_COUNTS = { mutuals: 420, notFollowingBack: 310, fans: 270 } as const;

// Shown first in "one-way" so the demo looks like the mockups
const FEATURED = [
  'studio.lumen',
  'marine_rando',
  'le.petit.atelier',
  'nora.photo',
  'cafe_des_arts',
  'julien.dev',
  'atelier_vert',
  'velo.club.aix',
];

const FIRST = [
  'alex',
  'atelier',
  'bistro',
  'camille',
  'chloe',
  'club',
  'eden',
  'elise',
  'emma',
  'hugo',
  'ines',
  'jade',
  'leo',
  'lina',
  'lou',
  'louis',
  'maison',
  'manon',
  'mila',
  'nina',
  'noah',
  'paul',
  'rose',
  'sacha',
  'sam',
  'studio',
  'theo',
  'tom',
  'yanis',
  'zoe',
];

const SECOND = [
  'art',
  'bakery',
  'books',
  'cafe',
  'ceramics',
  'cooks',
  'design',
  'dev',
  'films',
  'garden',
  'lab',
  'makes',
  'music',
  'nature',
  'paris',
  'photo',
  'plants',
  'runs',
  'shop',
  'sketch',
  'studio',
  'surf',
  'travels',
  'vintage',
  'yoga',
];

const SEPARATORS = ['.', '_', ''];

// 2019-01-01 to 2026-11-01, in Unix seconds
const START = 1_546_300_800;
const END = 1_793_491_200;

// Small seeded PRNG (mulberry32): same seed, same demo
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function createDemoExport(seed = 42): ParsedExport {
  const next = random(seed);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)] as T;
  const timestamp = () => Math.floor(START + next() * (END - START));

  const total = DEMO_COUNTS.mutuals + DEMO_COUNTS.notFollowingBack + DEMO_COUNTS.fans;
  const names = new Set(FEATURED);
  while (names.size < total) {
    const base = `${pick(FIRST)}${pick(SEPARATORS)}${pick(SECOND)}`;
    names.add(names.has(base) ? `${base}${String(Math.floor(next() * 90) + 10)}` : base);
  }

  const all = [...names];
  const notFollowingBack = all.slice(0, DEMO_COUNTS.notFollowingBack);
  const mutuals = all.slice(
    DEMO_COUNTS.notFollowingBack,
    DEMO_COUNTS.notFollowingBack + DEMO_COUNTS.mutuals,
  );
  const fans = all.slice(DEMO_COUNTS.notFollowingBack + DEMO_COUNTS.mutuals);

  const toAccounts = (usernames: string[]): Account[] =>
    usernames.map((username) => ({ username, timestamp: timestamp() }));

  return {
    followers: toAccounts([...mutuals, ...fans]),
    following: toAccounts([...notFollowingBack, ...mutuals]),
    extras: {},
  };
}
