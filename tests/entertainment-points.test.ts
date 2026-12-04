import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

/**
 * The casino balance is called "نقاط ترفيهية" everywhere a person can see it.
 * Chips/فيشات/رقائق/شيبس must not come back, and the copy must never suggest it
 * turns into cash or into the withdrawable points.
 */
const ROOT = join(__dirname, '..', 'src');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = walk(ROOT).filter((p) => p.endsWith('.ts') || p.endsWith('.tsx'));
const BANNED = ['فيشات', 'فيشة', 'رقائق', 'رقاقة', 'شيبس'];

describe('entertainment points wording', () => {
  it('no user-facing copy still calls the casino balance chips', () => {
    const hits: string[] = [];
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      for (const w of BANNED) {
        if (text.includes(w)) hits.push(`${f}: ${w}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it('says entertainment points where the casino balance is shown', () => {
    const lobby = readFileSync(join(ROOT, 'components/casino/CasinoLobby.tsx'), 'utf8');
    const casino = readFileSync(join(ROOT, 'app/casino/page.tsx'), 'utf8');
    const home = readFileSync(join(ROOT, 'app/page.tsx'), 'utf8');
    expect(lobby).toContain('النقاط الترفيهية');
    expect(casino).toContain('النقاط الترفيهية');
    expect(home).toContain('النقاط الترفيهية للكازينو');
  });

  it('keeps the no-cash, no-conversion wording', () => {
    const all = ['app/casino/page.tsx', 'app/casino/[slug]/page.tsx', 'components/casino/CasinoLobby.tsx', 'app/page.tsx']
      .map((p) => readFileSync(join(ROOT, p), 'utf8'))
      .join('\n');
    expect(all).toMatch(/بلا قيمة نقدية|بلا فلوس|لا قيمة نقدية/);
  });

  it('changes no identifiers, schema fields or routes', () => {
    const schema = readFileSync(join(__dirname, '..', 'prisma', 'schema.prisma'), 'utf8');
    expect(schema).toContain('casinoBalance');
    expect(readFileSync(join(ROOT, 'lib/chips.ts'), 'utf8')).toContain('export async function getChipBalance');
  });
});
