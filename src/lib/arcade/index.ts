import type { ArcadeGame, EngineName } from './types';
import { createRunner } from './runner';
import { createShooter } from './shooter';
import { createStack } from './stack';
import { createBreaker } from './breaker';
import { createSerpent } from './serpent';

export const ENGINES: Record<EngineName, () => ArcadeGame> = {
  runner: createRunner,
  shooter: createShooter,
  stack: createStack,
  breaker: createBreaker,
  serpent: createSerpent
};

export function isEngine(value: unknown): value is EngineName {
  return typeof value === 'string' && value in ENGINES;
}

export function createEngine(name: unknown): ArcadeGame | null {
  return isEngine(name) ? ENGINES[name]() : null;
}

export * from './types';
