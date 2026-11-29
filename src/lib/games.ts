import type { Game } from '@prisma/client';

export type QuizQuestion = { q: string; options: string[]; answer: number };

export type GameConfig = {
  questions?: QuizQuestion[];
  pairs?: number;
  rounds?: number;
  timeLimitSec?: number;
  /** Canvas engine id, for `ARCADE` games. */
  engine?: string;
  /** Hard ceiling on the score a single round can produce. */
  maxScore?: number;
  hintAr?: string;
  hintEn?: string;
  /** Accent colour used by the game card artwork. */
  accent?: string;
};

export function maxScoreFor(game: Pick<Game, 'type' | 'config'>): number {
  const cfg = (game.config ?? {}) as GameConfig;
  if (cfg.maxScore && cfg.maxScore > 0) return cfg.maxScore;
  if (cfg.questions?.length) return cfg.questions.length * 10;
  if (game.type === 'MEMORY') return (cfg.pairs ?? 8) * 10;
  if (game.type === 'ARCADE') return 1000;
  return 100;
}

export function minDurationMsFor(game: Pick<Game, 'type' | 'config'>): number {
  const cfg = (game.config ?? {}) as GameConfig;
  if (cfg.questions?.length) return cfg.questions.length * 700;
  if (game.type === 'REACTION') return 800;
  if (game.type === 'MEMORY') return 3000;
  if (game.type === 'ARCADE') return 2500;
  return 1500;
}

/** Strip correct answers before sending game config to the client. */
export function publicConfig(game: Pick<Game, 'config'>): GameConfig {
  const cfg = (game.config ?? {}) as GameConfig;
  if (!cfg.questions) return cfg;
  return {
    ...cfg,
    questions: cfg.questions.map((q) => ({ q: q.q, options: q.options, answer: -1 }))
  };
}

/**
 * Server-side scoring for quiz games: the client's claimed score is ignored.
 * Returns null when the payload cannot be scored server-side.
 */
export function scoreQuiz(game: Pick<Game, 'config'>, answers: unknown[]): number | null {
  const cfg = (game.config ?? {}) as GameConfig;
  if (!cfg.questions?.length) return null;
  if (!Array.isArray(answers) || answers.length !== cfg.questions.length) return null;
  let correct = 0;
  cfg.questions.forEach((q, i) => {
    const a = answers[i];
    if (typeof a === 'number' && Number.isInteger(a) && a === q.answer) correct++;
  });
  return correct * 10;
}
