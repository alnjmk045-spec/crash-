/**
 * FORTRESS V4.0 — extensible game engine contract and provider registry.
 *
 * Three rules, all enforced in code rather than in a comment:
 *
 *  1. Only original or licensed games can be registered. A licensed game must
 *     name its licence reference; an entry without one is refused.
 *  2. The server decides every outcome. `rejectClientOutcome` throws if a
 *     request body tries to carry a score, result, payout or similar value for
 *     an engine that settles on the server.
 *  3. Casino-mode engines pay into the CASINO unit only. An engine cannot
 *     declare that it pays into POINTS and be in casino mode.
 */

export type EngineMode = 'skill' | 'casino';
export type EngineUnit = 'POINTS' | 'CASINO';
export type EngineLicense = 'ORIGINAL' | 'LICENSED';

export type GameProvider = {
  id: string;
  name: string;
  license: EngineLicense;
  /** Required for LICENSED providers: contract or licence reference. */
  licenseRef?: string;
  active: boolean;
};

export interface GameEngine<State = unknown, Action = unknown> {
  id: string;
  providerId: string;
  mode: EngineMode;
  unit: EngineUnit;
  /** Server-side: create the initial state for a round. */
  start(ctx: { seed: string }): State;
  /** Server-side: apply one player action. The client sends actions, never results. */
  apply(state: State, action: Action): State;
  /** Server-side: the final result, computed from state only. */
  settle(state: State): { score: number };
}

export class EngineRegistryError extends Error {}

const providers = new Map<string, GameProvider>();
const engines = new Map<string, GameEngine>();

export function registerProvider(p: GameProvider): void {
  if (!p.id.trim() || !p.name.trim()) throw new EngineRegistryError('provider needs an id and a name');
  if (p.license !== 'ORIGINAL' && p.license !== 'LICENSED') {
    throw new EngineRegistryError('only original or licensed providers are allowed');
  }
  if (p.license === 'LICENSED' && !(p.licenseRef ?? '').trim()) {
    throw new EngineRegistryError('a licensed provider must name its licence reference');
  }
  if (providers.has(p.id)) throw new EngineRegistryError(`provider ${p.id} already registered`);
  providers.set(p.id, p);
}

export function registerEngine(e: GameEngine): void {
  const provider = providers.get(e.providerId);
  if (!provider) throw new EngineRegistryError(`unknown provider ${e.providerId}`);
  if (!provider.active) throw new EngineRegistryError(`provider ${e.providerId} is inactive`);
  if (e.mode === 'casino' && e.unit !== 'CASINO') {
    throw new EngineRegistryError('a casino engine can only pay into the CASINO unit');
  }
  if (e.mode === 'skill' && e.unit !== 'POINTS') {
    throw new EngineRegistryError('a skill engine can only pay into POINTS');
  }
  if (engines.has(e.id)) throw new EngineRegistryError(`engine ${e.id} already registered`);
  engines.set(e.id, e);
}

export function getEngine(id: string): GameEngine | undefined {
  return engines.get(id);
}

export function listProviders(): GameProvider[] {
  return [...providers.values()];
}

export function listEngines(): GameEngine[] {
  return [...engines.values()];
}

/** Test helper: start from an empty registry. */
export function resetRegistry(): void {
  providers.clear();
  engines.clear();
}

const OUTCOME_KEYS = [
  'score',
  'outcome',
  'result',
  'payout',
  'multiplier',
  'win',
  'won',
  'winnings',
  'prize',
  'balance'
];

/**
 * Throws when a request body tries to supply an outcome. Engines take actions;
 * the result is computed by `settle` on the server.
 */
export function rejectClientOutcome(body: unknown): void {
  if (!body || typeof body !== 'object') return;
  const keys = Object.keys(body as Record<string, unknown>).map((k) => k.toLowerCase());
  const bad = keys.filter((k) => OUTCOME_KEYS.includes(k));
  if (bad.length) {
    throw new EngineRegistryError(`the client cannot supply: ${bad.join(', ')}`);
  }
}

/** The platform's own games. Registered by code, so there is no third-party content here. */
export const ORIGINAL_PROVIDER: GameProvider = {
  id: 'fortress-originals',
  name: 'FORTRESS Originals',
  license: 'ORIGINAL',
  active: true
};
