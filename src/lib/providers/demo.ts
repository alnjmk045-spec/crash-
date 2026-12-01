import { randomBytes } from 'crypto';
import type { GameProviderAdapter, ProviderGameDTO, LaunchResult, SessionCheck } from './adapter';

/**
 * DEMO ADAPTER — a fully local, contract-free provider used to prove the
 * integration path end-to-end. It serves only FORTRESS-owned demo games, so no
 * third-party assets, APIs or trademarks are involved.
 */
export class DemoProviderAdapter implements GameProviderAdapter {
  readonly id = 'fortress-demo';
  readonly name = 'FORTRESS Demo Provider';
  readonly demoOnly = true;

  async authenticate() {
    return { ok: true, message: 'demo adapter needs no credentials' };
  }

  async syncCatalog(): Promise<ProviderGameDTO[]> {
    return [
      { externalId: 'demo-crash', title: 'Crash (demo)', category: 'modern', demo: true },
      { externalId: 'demo-plinko', title: 'Plinko (demo)', category: 'modern', demo: true },
      { externalId: 'demo-mines', title: 'Mines (demo)', category: 'modern', demo: true },
      { externalId: 'demo-roulette', title: 'European Roulette (demo)', category: 'classic', demo: true },
      { externalId: 'demo-blackjack', title: 'Blackjack (demo)', category: 'classic', demo: true }
    ];
  }

  async status() {
    return 'ACTIVE' as const;
  }

  async launch(input: { userId: string; externalId: string; demo: boolean }): Promise<LaunchResult> {
    const sessionId = `demo_${randomBytes(12).toString('hex')}`;
    const expiresAt = new Date(Date.now() + 30 * 60_000).toISOString();
    // The demo adapter launches a local route, never an external URL.
    return {
      url: `/casino/${input.externalId.replace(/^demo-/, '')}?demo=1&session=${sessionId}`,
      sessionId,
      expiresAt
    };
  }

  async validateSession(sessionId: string): Promise<SessionCheck> {
    if (!sessionId.startsWith('demo_')) return { valid: false, reason: 'unknown session' };
    return { valid: true, currency: 'DEMO' };
  }
}

export const demoProvider = new DemoProviderAdapter();
