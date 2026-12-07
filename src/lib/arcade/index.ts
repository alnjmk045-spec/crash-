import type { ArcadeGame, EngineName } from './types';
import { createRunner } from './runner';
import { createShooter } from './shooter';
import { createStack } from './stack';
import { createBreaker } from './breaker';
import { createSerpent } from './serpent';
import { createBlocks } from './blocks';
import { createMerge } from './merge';
import { createFlappy } from './flight';
import { createTiles } from './tiles';
import { createMoles } from './moles';
import { createAim } from './aim';
import { createBalloons } from './balloons';
import { createDarts } from './darts';
import { createHoops } from './hoops';
import { createPong } from './pong';
import { createTicTacToe } from './tictactoe';
import { createConnect4 } from './connect4';
import { createMinesweeper } from './minesweeper';
import { createPenalty } from './penalty';
import { createSudoku } from './sudoku';
import { createCatch } from './catch';
import { createMath } from './math';
import { createColour } from './colour';
import { createDodge } from './dodge';
import { createOdd } from './odd';
import { createLights } from './lights';
import { createSequence } from './sequence';
import { createSprint } from './sprint';
import { createSlide } from './slide';
import { createTiming } from './timing';
import { createPairs } from './pairs';
import { createWords } from './words';
import { createNumline } from './numline';
import { createCount } from './count';

export const ENGINES: Record<EngineName, () => ArcadeGame> = {
  runner: createRunner,
  shooter: createShooter,
  stack: createStack,
  breaker: createBreaker,
  serpent: createSerpent,
  blocks: createBlocks,
  merge: createMerge,
  flight: createFlappy,
  tiles: createTiles,
  moles: createMoles,
  aim: createAim,
  balloons: createBalloons,
  darts: createDarts,
  hoops: createHoops,
  pong: createPong,
  tictactoe: createTicTacToe,
  connect4: createConnect4,
  minesweeper: createMinesweeper,
  penalty: createPenalty,
  sudoku: createSudoku,
  catch: createCatch,
  math: createMath,
  colour: createColour,
  dodge: createDodge,
  odd: createOdd,
  lights: createLights,
  sequence: createSequence,
  sprint: createSprint,
  slide: createSlide,
  timing: createTiming,
  pairs: createPairs,
  words: createWords,
  numline: createNumline,
  count: createCount
};

export function isEngine(value: unknown): value is EngineName {
  return typeof value === 'string' && value in ENGINES;
}

export function createEngine(name: unknown): ArcadeGame | null {
  return isEngine(name) ? ENGINES[name]() : null;
}

export * from './types';
