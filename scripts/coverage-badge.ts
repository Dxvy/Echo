// Turns coverage/coverage-summary.json into a shields.io endpoint badge.
// The deploy workflow publishes it with the site, so the README badge needs no third-party service.
// Usage: node scripts/coverage-badge.ts [outputFile]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

interface CoverageSummary {
  total: { lines: { pct: number } };
}

const output = process.argv[2] ?? 'dist/badges/coverage.json';
const summary = JSON.parse(
  readFileSync('coverage/coverage-summary.json', 'utf8'),
) as CoverageSummary;
const pct = summary.total.lines.pct;

const color = pct >= 90 ? 'brightgreen' : pct >= 80 ? 'green' : pct >= 70 ? 'yellow' : 'red';

mkdirSync(dirname(output), { recursive: true });
writeFileSync(
  output,
  `${JSON.stringify({ schemaVersion: 1, label: 'coverage', message: `${String(pct)}%`, color })}\n`,
);
console.log(`Coverage badge: ${String(pct)}% -> ${output}`);
