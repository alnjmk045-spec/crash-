import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const route = readFileSync(
  join(__dirname, '../src/app/api/admin/[...path]/route.ts'),
  'utf8'
);

describe('admin settings access control', () => {
  it('requires settings.read before exposing platform settings', () => {
    expect(route).toMatch(/case 'settings':\s*\{\s*await requirePermission\(actor, 'settings\.read'\)/);
  });

  it('requires settings.write before changing platform settings', () => {
    expect(route).toMatch(/case 'settings':\s*\{\s*await requirePermission\(actor, 'settings\.write'\)/);
  });
});
