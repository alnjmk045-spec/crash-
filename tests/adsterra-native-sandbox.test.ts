import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildNativeSrcDoc } from '../src/components/Adsterra';

const src = readFileSync('src/components/Adsterra.tsx', 'utf8');
const lib = readFileSync('src/lib/adsterra.ts', 'utf8');

describe('adsterra native banner stays inside its slot', () => {
  it('runs in a sandboxed iframe with no same-origin and no top navigation', () => {
    const m = src.match(/sandbox="([^"]*)"/);
    expect(m).toBeTruthy();
    const flags = (m?.[1] ?? '').split(/\s+/);
    expect(flags).toContain('allow-scripts');
    expect(flags).not.toContain('allow-same-origin');
    expect(flags).not.toContain('allow-top-navigation');
    expect(flags).not.toContain('allow-top-navigation-by-user-activation');
  });
  it('keeps the popunder, social bar and smartlink switched off', () => {
    expect(lib).toMatch(/const ADSTERRA_KILL_SWITCH = true;/);
    expect(src).not.toMatch(/<AdsterraSiteFormats/);
  });
  it('the frame document only loads the one unit script', () => {
    const doc = buildNativeSrcDoc('https://example.org/21/abc123', 'container-abc123abc123abc123');
    expect(doc.match(/<script[^>]*src=/g)?.length).toBe(1);
    expect(doc).toContain('https://example.org/21/abc123');
  });
});
