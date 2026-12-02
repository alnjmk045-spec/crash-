import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const route = readFileSync(
  join(__dirname, '../src/app/api/casino/bet/route.ts'),
  'utf8'
);

describe('casino feature flag enforcement', () => {
  it('checks the global games switch before accepting a round', () => {
    expect(route).toMatch(/if \(!settings\.gamesEnabled\)[\s\S]{0,180}GAMES_DISABLED/);
  });

  it('checks the separate casino switch before accepting a round', () => {
    expect(route).toMatch(/if \(!settings\.casinoEnabled\)[\s\S]{0,180}CASINO_DISABLED/);
  });
});
