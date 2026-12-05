/**
 * FORTRESS V4.0 — game challenges (pure logic).
 *
 * Challenges are defined here, in code, and measured from verified sessions.
 * Nothing is stored and nothing is paid: finishing a challenge shows as done
 * on the page. (Points tasks already exist elsewhere on the platform and are
 * not touched or duplicated here.)
 */
import { cairoDateKey, dayBounds, weekBounds, type Week } from '@/lib/games/tournaments';
import type { SessionRow } from '@/lib/games/library';

export type ChallengeScope = 'DAILY' | 'WEEKLY';

export type ChallengeDef = {
  id: string;
  scope: ChallengeScope;
  titleAr: string;
  titleEn: string;
  target: number;
  /** Counts progress from the sessions inside the challenge window. */
  measure: (sessions: SessionRow[]) => number;
};

const finished = (s: SessionRow[]) => s.filter((x) => x.status === 'SUBMITTED' && x.submittedAt);

export const CHALLENGES: ChallengeDef[] = [
  {
    id: 'daily-three-games',
    scope: 'DAILY',
    titleAr: 'العب ٣ ألعاب مختلفة اليوم',
    titleEn: 'Play 3 different games today',
    target: 3,
    measure: (s) => new Set(finished(s).map((x) => x.gameSlug)).size
  },
  {
    id: 'daily-five-rounds',
    scope: 'DAILY',
    titleAr: 'أنهِ ٥ جولات اليوم',
    titleEn: 'Finish 5 rounds today',
    target: 5,
    measure: (s) => finished(s).length
  },
  {
    id: 'daily-high-score',
    scope: 'DAILY',
    titleAr: 'حقق ٨٠٪ من النتيجة القصوى في أي لعبة',
    titleEn: 'Reach 80% of the top score in any game',
    target: 1,
    measure: (s) => (finished(s).some((x) => x.maxScore > 0 && x.score / x.maxScore >= 0.8) ? 1 : 0)
  },
  {
    id: 'weekly-five-days',
    scope: 'WEEKLY',
    titleAr: 'العب في ٥ أيام مختلفة هذا الأسبوع',
    titleEn: 'Play on 5 different days this week',
    target: 5,
    measure: (s) => new Set(finished(s).map((x) => cairoDateKey(x.submittedAt!))).size
  },
  {
    id: 'weekly-twenty-rounds',
    scope: 'WEEKLY',
    titleAr: 'أنهِ ٢٠ جولة هذا الأسبوع',
    titleEn: 'Finish 20 rounds this week',
    target: 20,
    measure: (s) => finished(s).length
  },
  {
    id: 'weekly-five-games',
    scope: 'WEEKLY',
    titleAr: 'جرّب ٥ ألعاب مختلفة هذا الأسبوع',
    titleEn: 'Try 5 different games this week',
    target: 5,
    measure: (s) => new Set(finished(s).map((x) => x.gameSlug)).size
  }
];

export type ChallengeProgress = {
  id: string;
  scope: ChallengeScope;
  titleAr: string;
  titleEn: string;
  target: number;
  progress: number;
  done: boolean;
  windowStart: Date;
  windowEnd: Date;
};

export function windowFor(scope: ChallengeScope, now: Date): Week {
  return scope === 'DAILY' ? dayBounds(now) : weekBounds(now);
}

/** Progress for every challenge, measured only over sessions inside its own window. */
export function challengeProgress(sessions: SessionRow[], now: Date = new Date()): ChallengeProgress[] {
  return CHALLENGES.map((c) => {
    const w = windowFor(c.scope, now);
    const inWindow = sessions.filter((s) => s.submittedAt && s.submittedAt >= w.start && s.submittedAt < w.end);
    const raw = c.measure(inWindow);
    return {
      id: c.id,
      scope: c.scope,
      titleAr: c.titleAr,
      titleEn: c.titleEn,
      target: c.target,
      progress: Math.min(raw, c.target),
      done: raw >= c.target,
      windowStart: w.start,
      windowEnd: w.end
    };
  });
}
