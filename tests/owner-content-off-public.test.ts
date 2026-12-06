import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';

/**
 * The owner's own posts are not platform content. The launch pass found his
 * account in the public feed and a second sign-up of his ("kareem", username
 * zoz) ranked eighth on the home page. Every public surface reads its author
 * rule from one place so this cannot drift back.
 */
const read = (p: string) => readFileSync(p, 'utf8');

describe('one author rule for public content', () => {
  const lib = read('src/lib/videos.ts');

  it('excludes staff, the root owner and his own test sign-ups', () => {
    const block = lib.slice(lib.indexOf('export const PUBLIC_AUTHOR'), lib.indexOf('export function visibilityWhere'));
    expect(block).toContain("role: { notIn: ['STAFF', 'ROOT_ADMIN'] }");
    expect(block).toContain('isRoot: false');
    expect(block).toContain('username: { notIn: OWNER_SELF_USERNAMES }');
    expect(lib).toContain("export const OWNER_SELF_USERNAMES = ['zoz']");
  });

  it('answers the same question for a user row already in hand', () => {
    const fn = lib.slice(lib.indexOf('export function isPublicAuthor'));
    expect(fn).toContain("user.role === 'STAFF' || user.role === 'ROOT_ADMIN'");
    expect(fn).toContain('OWNER_SELF_USERNAMES.includes(user.username)');
  });
});

describe('no public surface queries videos without it', () => {
  const surfaces: [string, string][] = [
    ['the home feed', 'src/app/page.tsx'],
    ['the shorts API', 'src/app/api/videos/route.ts'],
    ['the following/trending feed', 'src/app/api/feed/route.ts'],
    ['search', 'src/app/api/search/route.ts'],
    ['a profile', 'src/app/u/[username]/page.tsx'],
    ['the profile API', 'src/app/api/users/[username]/route.ts'],
    ['a creator channel', 'src/app/creators/[username]/page.tsx'],
    ['the creators directory', 'src/app/creators/page.tsx'],
    ['the sitemap', 'src/app/sitemap.ts']
  ];

  for (const [label, path] of surfaces) {
    it(`${label} reads the rule`, () => {
      const src = read(path);
      expect(
        src.includes('visibilityWhere') || src.includes('PUBLIC_AUTHOR') || src.includes('isPublicAuthor'),
        `${path} must filter by the public author rule`
      ).toBe(true);
    });
  }
});

describe('a direct link does not open the owner\'s posts', () => {
  const page = read('src/app/v/[id]/page.tsx');

  it('returns not-found for a non-public author to a stranger', () => {
    const load = page.slice(page.indexOf('async function loadVideo'), page.indexOf('export async function generateMetadata'));
    expect(load).toContain('isPublicAuthor(video.author)');
    expect(load).toContain('video.authorId !== viewer?.id');
    expect(load).toContain('return null');
  });
});

describe('a deactivated account has no public page', () => {
  it('the profile page answers not-found for anything but an active account', () => {
    const page = read('src/app/u/[username]/page.tsx');
    expect(page).toContain("if (user.status !== 'ACTIVE') notFound();");
  });

  it('the profile API does too', () => {
    const route = read('src/app/api/users/[username]/route.ts');
    expect(route).toContain("user.status !== 'ACTIVE'");
  });

  it('and the shared author rule drops it from every feed', () => {
    const lib = read('src/lib/videos.ts');
    const block = lib.slice(lib.indexOf('export const PUBLIC_AUTHOR'), lib.indexOf('export function visibilityWhere'));
    expect(block).toContain("status: 'ACTIVE'");
    const fn = lib.slice(lib.indexOf('export function isPublicAuthor'));
    expect(fn).toContain("user.status !== 'ACTIVE'");
  });
});
