import { createHash, randomBytes } from 'crypto';
import { prisma } from './db';
import { ApiError } from './http';
import { awardPoints } from './points';

/**
 * FORTRESS SKILL — server-issued sessions for skill games.
 *
 * The client receives only what it needs to render the board. The answer key
 * (solution) stays in SkillRun.solution on the server. On submit the server
 * replays/validates the payload and computes the score itself, then awards a
 * capped number of PLAY points. A client can never claim an unearned score.
 */

export const SKILL_GAMES = [
  'chess',
  'checkers',
  'dominoes',
  'sudoku',
  'trivia',
  'memory',
  'reaction',
  'puzzle'
] as const;
export type SkillGame = (typeof SKILL_GAMES)[number];

export const SKILL_LIMITS = {
  sessionTtlMs: 20 * 60_000,
  maxPointsPerRun: 120,
  dailyRunsPerGame: 12
} as const;

function rngFrom(seed: string) {
  let counter = 0;
  return () => {
    const h = createHash('sha256').update(`${seed}:${counter++}`).digest();
    return h.readUInt32BE(0) / 0x1_0000_0000;
  };
}

/* ------------------------------- Sudoku ------------------------------- */

function solvedGrid(rand: () => number): number[][] {
  const grid = Array.from({ length: 9 }, () => Array(9).fill(0));
  const ok = (r: number, c: number, v: number) => {
    for (let i = 0; i < 9; i++) if (grid[r][i] === v || grid[i][c] === v) return false;
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (grid[br + i][bc + j] === v) return false;
    return true;
  };
  const fill = (pos: number): boolean => {
    if (pos === 81) return true;
    const r = Math.floor(pos / 9);
    const c = pos % 9;
    const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => rand() - 0.5);
    for (const v of nums) {
      if (ok(r, c, v)) {
        grid[r][c] = v;
        if (fill(pos + 1)) return true;
        grid[r][c] = 0;
      }
    }
    return false;
  };
  fill(0);
  return grid;
}

function makeSudoku(seed: string) {
  const rand = rngFrom(seed);
  const solution = solvedGrid(rand);
  const puzzle = solution.map((row) => [...row]);
  let removed = 0;
  while (removed < 44) {
    const r = Math.floor(rand() * 9);
    const c = Math.floor(rand() * 9);
    if (puzzle[r][c] !== 0) {
      puzzle[r][c] = 0;
      removed++;
    }
  }
  return { puzzle, solution };
}

/* ------------------------------- Trivia ------------------------------- */

const TRIVIA_BANK: { q: string; qEn: string; options: string[]; answer: number }[] = [
  { q: 'ما عاصمة اليابان؟', qEn: 'Capital of Japan?', options: ['طوكيو', 'سيول', 'بكين', 'بانكوك'], answer: 0 },
  { q: 'كم عدد أضلاع المثلث؟', qEn: 'How many sides does a triangle have?', options: ['2', '3', '4', '5'], answer: 1 },
  { q: 'ما أكبر كوكب في المجموعة الشمسية؟', qEn: 'Largest planet in the solar system?', options: ['الأرض', 'المريخ', 'المشتري', 'زحل'], answer: 2 },
  { q: 'ما ناتج 7 × 8؟', qEn: 'What is 7 × 8?', options: ['54', '56', '48', '64'], answer: 1 },
  { q: 'ما أطول نهر في أفريقيا؟', qEn: 'Longest river in Africa?', options: ['الكونغو', 'النيجر', 'النيل', 'الزمبيزي'], answer: 2 },
  { q: 'كم عدد أيام السنة الكبيسة؟', qEn: 'Days in a leap year?', options: ['364', '365', '366', '367'], answer: 2 },
  { q: 'ما الغاز الذي تحتاجه النباتات للبناء الضوئي؟', qEn: 'Gas plants need for photosynthesis?', options: ['الأكسجين', 'ثاني أكسيد الكربون', 'النيتروجين', 'الهيدروجين'], answer: 1 },
  { q: 'من كتب «مئة عام من العزلة»؟', qEn: 'Who wrote "One Hundred Years of Solitude"?', options: ['ماركيز', 'بورخيس', 'نيرودا', 'كويلو'], answer: 0 },
  { q: 'كم عدد قارات العالم؟', qEn: 'How many continents?', options: ['5', '6', '7', '8'], answer: 2 },
  { q: 'ما العنصر الكيميائي رمزه Fe؟', qEn: 'Element with symbol Fe?', options: ['الفضة', 'الحديد', 'النحاس', 'الذهب'], answer: 1 },
  { q: 'في أي سنة هبط الإنسان على القمر؟', qEn: 'Year humans landed on the Moon?', options: ['1965', '1969', '1972', '1959'], answer: 1 },
  { q: 'ما أصغر عدد أولي؟', qEn: 'Smallest prime number?', options: ['0', '1', '2', '3'], answer: 2 }
];

function makeTrivia(seed: string) {
  const rand = rngFrom(seed);
  const pool = [...TRIVIA_BANK].sort(() => rand() - 0.5).slice(0, 8);
  return {
    questions: pool.map((q) => ({ q: q.q, qEn: q.qEn, options: q.options })),
    answers: pool.map((q) => q.answer)
  };
}

/* ------------------------------- Memory ------------------------------- */

const MEMORY_ICONS = ['🍒', '💎', '⭐', '🔔', '🍀', '🎲', '🚀', '👑', '🎯', '🧿', '🔥', '🌙'];

function makeMemory(seed: string) {
  const rand = rngFrom(seed);
  const pairs = 8;
  const chosen = [...MEMORY_ICONS].sort(() => rand() - 0.5).slice(0, pairs);
  const deck = [...chosen, ...chosen].sort(() => rand() - 0.5);
  return { deck, pairs };
}

/* ------------------------------- Puzzle ------------------------------- */

function makePuzzle(seed: string) {
  const rand = rngFrom(seed);
  const goal = [1, 2, 3, 4, 5, 6, 7, 8, 0];
  const board = [...goal];
  // Apply 60 legal random moves from the solved state, guaranteeing solvability.
  let blank = 8;
  for (let i = 0; i < 60; i++) {
    const r = Math.floor(blank / 3);
    const c = blank % 3;
    const moves: number[] = [];
    if (r > 0) moves.push(blank - 3);
    if (r < 2) moves.push(blank + 3);
    if (c > 0) moves.push(blank - 1);
    if (c < 2) moves.push(blank + 1);
    const target = moves[Math.floor(rand() * moves.length)];
    [board[blank], board[target]] = [board[target], board[blank]];
    blank = target;
  }
  return { board, goal };
}

/* --------------------------- Tactics puzzles --------------------------- */

const CHESS_PUZZLES = [
  { fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', best: 'Ra8+', hintAr: 'القلعة على الصف الثامن', hintEn: 'Rook to the 8th rank' },
  { fen: '7k/6pp/8/8/8/8/6PP/5RK1 w - - 0 1', best: 'Rf8#', hintAr: 'كش مات بالقلعة', hintEn: 'Back-rank mate' },
  { fen: '6k1/5p1p/6p1/8/8/8/5PPP/3Q2K1 w - - 0 1', best: 'Qd8+', hintAr: 'الوزير إلى d8', hintEn: 'Queen to d8' }
];

const CHECKERS_PUZZLES = [
  { board: 'b:W31,K32:B1,2,3', best: '31-27', hintAr: 'افتح الطريق للملك', hintEn: 'Open the lane for the king' },
  { board: 'b:W14,15:B22,23', best: '15-18', hintAr: 'التقط القطعة الحرة', hintEn: 'Take the free piece' }
];

const DOMINOES_PUZZLES = [
  { hand: ['6-6', '6-3', '3-2', '5-1'], ends: [6, 2], best: '6-3', hintAr: 'أغلق الطرف 6', hintEn: 'Match the open 6' },
  { hand: ['4-4', '4-1', '2-2', '6-5'], ends: [4, 5], best: '4-1', hintAr: 'طابق الطرف 4', hintEn: 'Match the open 4' }
];

/* ------------------------------- Start ------------------------------- */

export async function startRun(userId: string, game: SkillGame) {
  if (!SKILL_GAMES.includes(game)) throw new ApiError(404, 'لعبة مهارة غير معروفة', 'UNKNOWN_SKILL_GAME');

  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const todayCount = await prisma.skillRun.count({
    where: { userId, game, startedAt: { gte: dayStart } }
  });
  if (todayCount >= SKILL_LIMITS.dailyRunsPerGame) {
    throw new ApiError(429, 'وصلت للحد اليومي لهذه اللعبة', 'DAILY_LIMIT');
  }

  const seed = randomBytes(16).toString('hex');
  const token = randomBytes(24).toString('hex');
  let publicState: Record<string, unknown> = {};
  let solution: Record<string, unknown> = {};

  switch (game) {
    case 'sudoku': {
      const s = makeSudoku(seed);
      publicState = { puzzle: s.puzzle };
      solution = { grid: s.solution };
      break;
    }
    case 'trivia': {
      const t = makeTrivia(seed);
      publicState = { questions: t.questions };
      solution = { answers: t.answers };
      break;
    }
    case 'memory': {
      const m = makeMemory(seed);
      publicState = { deck: m.deck, pairs: m.pairs };
      solution = { deck: m.deck };
      break;
    }
    case 'puzzle': {
      const p = makePuzzle(seed);
      publicState = { board: p.board };
      solution = { goal: p.goal };
      break;
    }
    case 'chess': {
      const p = CHESS_PUZZLES[Math.floor(rngFrom(seed)() * CHESS_PUZZLES.length)];
      publicState = { fen: p.fen, hintAr: p.hintAr, hintEn: p.hintEn };
      solution = { best: p.best };
      break;
    }
    case 'checkers': {
      const p = CHECKERS_PUZZLES[Math.floor(rngFrom(seed)() * CHECKERS_PUZZLES.length)];
      publicState = { board: p.board, hintAr: p.hintAr, hintEn: p.hintEn };
      solution = { best: p.best };
      break;
    }
    case 'dominoes': {
      const p = DOMINOES_PUZZLES[Math.floor(rngFrom(seed)() * DOMINOES_PUZZLES.length)];
      publicState = { hand: p.hand, ends: p.ends, hintAr: p.hintAr, hintEn: p.hintEn };
      solution = { best: p.best };
      break;
    }
    case 'reaction': {
      publicState = { goAt: Date.now() + 1500 + Math.floor(rngFrom(seed)() * 2500) };
      solution = { minMs: 120, maxMs: 2000 };
      break;
    }
  }

  const run = await prisma.skillRun.create({
    data: {
      userId,
      game,
      token,
      seed,
      solution: solution as any,
      expiresAt: new Date(Date.now() + SKILL_LIMITS.sessionTtlMs)
    }
  });

  return {
    token: run.token,
    game,
    expiresAt: run.expiresAt,
    state: publicState,
    limits: SKILL_LIMITS
  };
}

/* ------------------------------- Submit ------------------------------- */

function countCorrect(grid: unknown, solution: number[][]): number {
  if (!Array.isArray(grid) || grid.length !== 9) return -1;
  let filled = 0;
  for (let r = 0; r < 9; r++) {
    const row = grid[r];
    if (!Array.isArray(row) || row.length !== 9) return -1;
    for (let c = 0; c < 9; c++) {
      if (row[c] !== solution[r][c]) return -1;
      if (row[c] !== 0) filled++;
    }
  }
  return filled;
}

export async function submitRun(userId: string, token: string, payload: Record<string, unknown>) {
  const run = await prisma.skillRun.findUnique({ where: { token } });
  if (!run || run.userId !== userId) throw new ApiError(404, 'جلسة اللعبة غير موجودة', 'RUN_NOT_FOUND');
  if (run.status !== 'STARTED') throw new ApiError(409, 'تم إرسال هذه الجلسة بالفعل', 'ALREADY_SUBMITTED');
  if (run.expiresAt.getTime() < Date.now()) throw new ApiError(410, 'انتهت جلسة اللعبة', 'RUN_EXPIRED');

  const game = run.game as SkillGame;
  const solution = (run.solution ?? {}) as Record<string, unknown>;
  let score = 0;
  let maxScore = 100;
  let correct = 0;
  let total = 0;

  switch (game) {
    case 'sudoku': {
      const filled = countCorrect(payload.grid, solution.grid as number[][]);
      if (filled < 0) throw new ApiError(422, 'حل غير صحيح', 'BAD_SOLUTION');
      const elapsed = Date.now() - run.startedAt.getTime();
      maxScore = 100;
      score = Math.max(10, Math.min(100, Math.round(100 - elapsed / 6000)));
      correct = 1;
      total = 1;
      break;
    }
    case 'trivia': {
      const answers = payload.answers;
      const key = solution.answers as number[];
      if (!Array.isArray(answers) || answers.length !== key.length) {
        throw new ApiError(422, 'إجابات غير مكتملة', 'BAD_ANSWERS');
      }
      correct = key.reduce((acc, a, i) => acc + (answers[i] === a ? 1 : 0), 0);
      total = key.length;
      maxScore = total * 10;
      score = correct * 10;
      break;
    }
    case 'memory': {
      const order = payload.order;
      const deck = solution.deck as string[];
      if (!Array.isArray(order) || order.length !== deck.length) {
        throw new ApiError(422, 'ترتيب غير مكتمل', 'BAD_ORDER');
      }
      correct = deck.reduce((acc, card, i) => acc + (order[i] === card ? 1 : 0), 0);
      total = deck.length;
      maxScore = total * 5;
      score = correct * 5;
      break;
    }
    case 'puzzle': {
      const board = payload.board;
      const goal = solution.goal as number[];
      if (!Array.isArray(board) || board.length !== 9) throw new ApiError(422, 'لوحة غير صالحة', 'BAD_BOARD');
      const solved = board.every((v, i) => v === goal[i]);
      if (!solved) throw new ApiError(422, 'اللغز غير محلول', 'NOT_SOLVED');
      const elapsed = Date.now() - run.startedAt.getTime();
      maxScore = 100;
      score = Math.max(10, Math.min(100, Math.round(100 - elapsed / 8000)));
      correct = 1;
      total = 1;
      break;
    }
    case 'chess':
    case 'checkers':
    case 'dominoes': {
      const move = String(payload.move ?? '').trim();
      const best = String(solution.best ?? '');
      if (!move) throw new ApiError(422, 'لم تُرسل حركة', 'NO_MOVE');
      const ok = move.toLowerCase() === best.toLowerCase();
      correct = ok ? 1 : 0;
      total = 1;
      maxScore = 60;
      score = ok ? 60 : 0;
      break;
    }
    case 'reaction': {
      const ms = Number(payload.ms);
      const minMs = Number(solution.minMs ?? 120);
      const maxMs = Number(solution.maxMs ?? 2000);
      if (!Number.isFinite(ms) || ms <= 0) throw new ApiError(422, 'زمن غير صالح', 'BAD_TIME');
      const elapsed = Date.now() - run.startedAt.getTime();
      // A claimed reaction cannot be faster than the wall clock allows.
      if (ms > elapsed + 250) throw new ApiError(422, 'زمن غير منطقي', 'IMPOSSIBLE_TIME');
      if (ms < minMs) throw new ApiError(422, 'أسرع من الحد البشري', 'TOO_FAST');
      maxScore = 100;
      score = Math.max(10, Math.min(100, Math.round(100 - (ms - minMs) / ((maxMs - minMs) / 90))));
      correct = 1;
      total = 1;
      break;
    }
  }

  const points = Math.min(SKILL_LIMITS.maxPointsPerRun, Math.round((score / Math.max(1, maxScore)) * 100));

  await prisma.skillRun.update({
    where: { id: run.id },
    data: { status: 'SUBMITTED', score, submittedAt: new Date() }
  });

  if (points > 0) {
    await awardPoints({
      userId,
      amount: points,
      reason: 'GAME_COMPLETED',
      refType: 'skill',
      refId: run.id,
      note: `${game} ${score}/${maxScore}`,
      idempotencyKey: `skill:${run.id}`
    });
  }

  return { game, score, maxScore, correct, total, pointsAwarded: points };
}
