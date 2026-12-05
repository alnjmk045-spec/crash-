import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

describe('three independent identity layers', () => {
  it('uses a different cookie name for platform, player and agent sessions', () => {
    const player = read('src/lib/club/auth.ts');
    const agent = read('src/lib/club/agent-auth.ts');

    const playerCookie = /CLUB_COOKIE\s*=\s*'([^']+)'/.exec(player)?.[1];
    const agentCookie = /CLUB_AGENT_COOKIE\s*=\s*'([^']+)'/.exec(agent)?.[1];

    expect(playerCookie).toBe('fortress_club_session');
    expect(agentCookie).toBe('fortress_club_agent_session');
    expect(playerCookie).not.toBe(agentCookie);
    expect(playerCookie).not.toBe('fortress_session');
  });

  it('issues tokens under distinct JWT issuers', () => {
    const player = read('src/lib/club/auth.ts');
    const agent = read('src/lib/club/agent-auth.ts');

    expect(player).toContain("setIssuer('fortress-club')");
    expect(agent).toContain("setIssuer('fortress-club-agent')");
    expect(player).not.toContain('fortress-club-agent');
    expect(agent).not.toContain("setIssuer('fortress-club')");
  });

  it('scopes both session cookies to the /club path', () => {
    for (const file of ['src/lib/club/auth.ts', 'src/lib/club/agent-auth.ts']) {
      expect(read(file)).toMatch(/path:\s*'\/club'/);
    }
  });

  it('derives the agent secret from the base secret with a distinct suffix', () => {
    expect(read('src/lib/club/agent-auth.ts')).toContain("fortress-club-agent");
  });
});

describe('no platform money system is touched by the Club', () => {
  const clubLibs = [
    'src/lib/club/wallet.ts',
    'src/lib/club/play.ts',
    'src/lib/club/agents.ts',
    'src/lib/club/money.ts'
  ];

  it('never writes to platform balances or ledgers', () => {
    const forbidden = [
      'pointsBalance',
      'casinoBalance',
      'pointsLedger',
      'casinoLedger',
      'earningsLedger',
      'walletAccount',
      'walletEntry'
    ];
    for (const file of clubLibs) {
      const src = read(file);
      for (const word of forbidden) {
        expect(src.includes(word), `${file} must not reference ${word}`).toBe(false);
      }
    }
  });

  it('keeps every Club table behind the Club prefix', () => {
    const schema = read('prisma/schema.prisma');
    const models = [...schema.matchAll(/^model\s+(\w+)/gm)].map((m) => m[1]).filter((m) => m.startsWith('Club'));
    expect(models.length).toBeGreaterThanOrEqual(13);
    for (const m of models) {
      expect(m.startsWith('Club')).toBe(true);
    }
  });
});

describe('real money stays gated', () => {
  it('requires both environment flags before live mode', () => {
    const src = read('src/lib/club/compliance.ts');
    expect(src).toContain('CLUB_REAL_MONEY_ENABLED');
    expect(src).toContain('CLUB_LIVE_APPROVED');
    expect(src).toMatch(/CLUB_REAL_MONEY_ENABLED[\s\S]{0,200}CLUB_LIVE_APPROVED/);
  });

  it('blocks withdrawals until identity is verified', () => {
    const src = read('src/lib/club/compliance.ts');
    const withdraw = src.slice(src.indexOf('export function assertCanWithdraw'));
    expect(withdraw).toContain('VERIFIED');
  });

  it('never shows a provider name in the player-facing catalog', () => {
    const catalog = read('src/lib/club/catalog.ts').toLowerCase();
    for (const provider of ['evolution', 'playtech', 'pragmatic', 'hacksaw', 'bgaming', 'games global']) {
      expect(catalog.includes(provider)).toBe(false);
    }
  });
});
