import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');

/**
 * `.vercelignore` uses gitignore semantics, so an unanchored `design/` matches a
 * directory named design at ANY depth. That silently dropped /admin/design,
 * /api/admin/design and /design from the production build: the files were in
 * the repo, the routes were never uploaded, and every one of them answered 404.
 * Every entry has to be root-anchored.
 */
describe('.vercelignore only excludes root-level folders', () => {
  const entries = read('.vercelignore')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  it('has no unanchored pattern that could match a source route', () => {
    expect(entries.length).toBeGreaterThan(0);
    const unanchored = entries.filter((line) => !line.startsWith('/'));
    expect(unanchored).toEqual([]);
  });

  it('keeps the design routes in the upload', () => {
    expect(existsSync(join(root, 'src/app/admin/design/page.tsx'))).toBe(true);
    expect(existsSync(join(root, 'src/app/api/admin/design/route.ts'))).toBe(true);
    const ignored = entries.filter((line) => /(^|\/)design\/?$/.test(line) && !line.startsWith('/'));
    expect(ignored).toEqual([]);
  });
});
