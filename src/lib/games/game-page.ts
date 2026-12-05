/**
 * Per-game page content (pure). Everything shown about a game comes from the
 * game's own row and from sessions that were recorded and verified. A game
 * with no rounds shows zeros and says so; nothing is filled in.
 */
import { categoryOf, isCasinoType, unitFor, type BalanceUnit, type LibraryCategory } from '@/lib/games/library';

export type HowItWorks = { scoring: string[]; verification: string };

const VERIFICATION: Record<string, string> = {
  ARCADE: 'جولتك تُعاد على الخادم من حركاتك، والنتيجة تُحسب هناك. لا يمكن إرسال نتيجة من المتصفح.',
  MEMORY: 'الخادم يحدد ترتيب البطاقات ويعيد تشغيل قلباتك للتحقق قبل احتساب النتيجة.',
  REACTION: 'الخادم يحدد لحظة ظهور اللون الذهبي ويقيس ضغطتك بساعته، فتتضمن النتيجة زمن الاتصال.',
  QUIZ: 'إجاباتك تُقارن بالمفتاح على الخادم. المتصفح لا يرسل نتيجة.',
  TRIVIA: 'إجاباتك تُقارن بالمفتاح على الخادم. المتصفح لا يرسل نتيجة.',
  PUZZLE: 'إجاباتك تُقارن بالمفتاح على الخادم. المتصفح لا يرسل نتيجة.',
  DAILY_CHALLENGE: 'إجاباتك تُقارن بالمفتاح على الخادم. محاولة واحدة كل يوم.'
};

export function howItWorks(
  type: string,
  cfg: { questions?: unknown[]; pairs?: number; rounds?: number; timeLimitSec?: number } | null,
  pointsReward: number
): HowItWorks {
  const scoring: string[] = [];
  const q = cfg?.questions?.length ?? 0;
  if (type === 'MEMORY') {
    const pairs = Math.min(8, Math.max(4, cfg?.pairs || 6));
    scoring.push(`اقلب بطاقتين في كل محاولة وطابق ${pairs} أزواج. إكمال الجولة = ${pairs * 10} نقطة نتيجة.`);
  } else if (type === 'REACTION') {
    const rounds = Math.min(10, Math.max(3, cfg?.rounds || 5));
    scoring.push(`${rounds} جولات. اضغط فور ظهور اللون الذهبي. النتيجة من ١٠٠ حسب متوسط زمنك (١٠٠ عند ٢٠٠ مللي ثانية، ونقطة أقل لكل ١٢ مللي ثانية).`);
  } else if (type === 'ARCADE') {
    scoring.push('النتيجة تأتي من أداء الجولة نفسها حتى حد أقصى ثابت للعبة.');
  } else if (q > 0) {
    scoring.push(`${q} سؤالًا. كل إجابة صحيحة = ١٠ نقاط نتيجة.`);
    if (cfg?.timeLimitSec) scoring.push(`الوقت المقترح: ${cfg.timeLimitSec} ثانية.`);
  }
  if (!isCasinoType(type) && pointsReward > 0) {
    scoring.push(`مكافأة الجولة حتى ${pointsReward} نقطة بحسب نسبة النتيجة، ضمن الحد اليومي للألعاب.`);
  }
  return { scoring, verification: VERIFICATION[type] ?? 'النتائج تُحقَّق على الخادم.' };
}

export type SessionAgg = { status: string; score: number; maxScore: number; durationMs: number; userId: string };

export type GameAggregate = {
  rounds: number;
  finished: number;
  players: number;
  bestScore: number;
  avgScore: number;
  avgDurationSec: number;
};

export function aggregate(sessions: SessionAgg[]): GameAggregate {
  const done = sessions.filter((s) => s.status === 'SUBMITTED');
  const sum = (f: (s: SessionAgg) => number) => done.reduce((t, s) => t + f(s), 0);
  return {
    rounds: sessions.length,
    finished: done.length,
    players: new Set(done.map((s) => s.userId)).size,
    bestScore: done.reduce((m, s) => Math.max(m, s.score), 0),
    avgScore: done.length ? Math.round(sum((s) => s.score) / done.length) : 0,
    avgDurationSec: done.length ? Math.round(sum((s) => s.durationMs) / done.length / 1000) : 0
  };
}

export function myBest(sessions: SessionAgg[], userId: string): number | null {
  const mine = sessions.filter((s) => s.userId === userId && s.status === 'SUBMITTED');
  return mine.length ? mine.reduce((m, s) => Math.max(m, s.score), 0) : null;
}

export type GameDetail = {
  slug: string;
  titleAr: string;
  titleEn: string;
  description: string;
  type: string;
  icon: string;
  category: LibraryCategory;
  unit: BalanceUnit;
  pointsReward: number;
};

export function toDetail(g: {
  slug: string; titleAr: string; titleEn: string; description: string; type: string; icon: string | null; pointsReward: number;
}): GameDetail {
  return {
    slug: g.slug, titleAr: g.titleAr, titleEn: g.titleEn, description: g.description, type: g.type,
    icon: g.icon || '🎮', category: categoryOf(g.type), unit: unitFor(g.type), pointsReward: g.pointsReward
  };
}
