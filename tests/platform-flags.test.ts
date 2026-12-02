import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const route = readFileSync(
  join(__dirname, '../src/app/api/platform/flags/route.ts'),
  'utf8'
);

describe('public platform flags', () => {
  it('fails closed for optional modules when settings cannot be loaded', () => {
    expect(route).toMatch(/casinoEnabled:\s*s\?\.casinoEnabled\s*\?\?\s*false/);
    expect(route).toMatch(/gamesEnabled:\s*s\?\.gamesEnabled\s*\?\?\s*false/);
    expect(route).toMatch(/adsEnabled:\s*s\?\.adsEnabled\s*\?\?\s*false/);
    expect(route).toMatch(/maintenanceMode:\s*s\?\.maintenanceMode\s*\?\?\s*true/);
  });
});
