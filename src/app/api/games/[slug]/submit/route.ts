import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { gameSubmitSchema } from '@/lib/validation';
import { validateGameSubmission, gamePointsForScore } from '@/lib/antifraud';
import { minDurationMsFor, scoreQuiz, maxScoreFor } from '@/lib/games';
import { awardPoints, POINTS_RULES } from '@/lib/points';
import { notify } from '@/lib/notify';
import { isEngine } from '@/lib/arcade';
import { playedTimeIsPlausible, verifyArcadeReplay } from '@/lib/games/replay';
import type { GameConfig } from '@/lib/games';
import { hasAnswerKey, memoryPairs, reactionRounds, verifyMemory, verifyReaction, MIN_MS_PER_MOVE } from '@/lib/games/server-state';
import { gameSecret } from '../_session';

export const runtime = 'nodejs';

type Params = { params: { slug: string } };

export async function POST(req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    await checkRateLimit(`games-slug-submit:${user.id}`, 60, 60);
    const body = gameSubmitSchema.parse(await readJson(req));

    const session = await prisma.gameSession.findUnique({ where: { token: body.token }, include: { game: true } });
    if (!session || session.userId !== user.id || session.game.slug !== params.slug) {
      throw new ApiError(404, 'جلسة اللعبة غير موجودة', 'SESSION_NOT_FOUND');
    }

    const now = new Date();
    const elapsedMs = now.getTime() - session.startedAt.getTime();

    // ARCADE: the score is computed here by replaying the player's inputs. The
    // client's score is never read. Other types keep the earlier path (quiz is
    // already server-scored; memory/reaction/puzzle are tracked separately).
    let claimedScore: number;
    let serverScore: number | null = null;
    if (session.game.type === 'ARCADE') {
      const engine = (session.game.config as GameConfig | null)?.engine;
      if (!isEngine(engine)) throw new ApiError(422, 'اللعبة غير مدعومة للتحقق', 'ENGINE_UNKNOWN');
      if (body.replay === undefined) throw new ApiError(422, 'سجل الجولة مطلوب', 'REPLAY_REQUIRED');
      const v = verifyArcadeReplay(engine, session.token, session.maxScore, body.replay);
      if (!v.ok) throw new ApiError(422, v.message, v.code);
      if (!playedTimeIsPlausible(v.steps, elapsedMs)) {
        throw new ApiError(422, 'زمن الجلسة غير منطقي — تم رفض النتيجة', 'TOO_FAST');
      }
      serverScore = v.score;
      claimedScore = v.score;
    } else if (session.game.type === 'MEMORY') {
      const v = verifyMemory(gameSecret(), session.token, memoryPairs(session.game.config as { pairs?: number }), body.flips);
      if (!v.ok) throw new ApiError(422, v.message, v.code);
      if (v.moves * MIN_MS_PER_MOVE > elapsedMs + 3000) {
        throw new ApiError(422, 'زمن الجلسة غير منطقي — تم رفض النتيجة', 'TOO_FAST');
      }
      serverScore = v.score;
      claimedScore = v.score;
    } else if (session.game.type === 'REACTION') {
      const v = verifyReaction(
        gameSecret(),
        session.token,
        reactionRounds(session.game.config as { rounds?: number }),
        body.reactions,
        { startedAtMs: session.startedAt.getTime(), nowMs: now.getTime() }
      );
      if (!v.ok) throw new ApiError(422, v.message, v.code);
      serverScore = v.score;
      claimedScore = v.score;
    } else if (hasAnswerKey(session.game.config as { questions?: unknown[] })) {
      // Quiz, trivia, puzzle, daily challenge: scored from answers against the key.
      // If the answers do not fit the key the submit is refused, never scored from a client number.
      const scored = scoreQuiz(session.game, body.answers ?? []);
      if (scored === null) throw new ApiError(422, 'الإجابات غير صالحة', 'BAD_ANSWERS');
      serverScore = scored;
      claimedScore = scored;
    } else {
      throw new ApiError(422, 'نوع اللعبة غير مدعوم للتسجيل', 'UNSUPPORTED_TYPE');
    }

    const validation = validateGameSubmission({
      startedAt: session.startedAt,
      submittedAt: now,
      expiresAt: session.expiresAt,
      score: claimedScore,
      maxScore: session.maxScore,
      minDurationMs: minDurationMsFor(session.game),
      alreadySubmitted: session.status !== 'STARTED'
    });
    if (!validation.ok) throw new ApiError(422, validation.message, validation.code);

    // Quiz games are scored on the server; client score is ignored.
    serverScore = serverScore ?? scoreQuiz(session.game, body.answers ?? []);
    const finalScore = serverScore ?? claimedScore;
    if (finalScore > session.maxScore) throw new ApiError(422, 'النتيجة أكبر من الحد الأقصى', 'BAD_SCORE');

    // Daily cap for game points.
    const dayStart = new Date();
    dayStart.setUTCHours(0, 0, 0, 0);
    const todayPoints = await prisma.pointsLedger.aggregate({
      where: {
        userId: user.id,
        createdAt: { gte: dayStart },
        reason: { in: ['GAME_COMPLETED', 'GAME_ACHIEVEMENT', 'DAILY_CHALLENGE'] }
      },
      _sum: { amount: true }
    });
    const remainingCap = Math.max(0, POINTS_RULES.MAX_DAILY_GAME_POINTS - (todayPoints._sum.amount ?? 0));
    const base = session.game.type === 'DAILY_CHALLENGE' ? POINTS_RULES.DAILY_CHALLENGE : session.game.pointsReward;
    const points = Math.min(remainingCap, gamePointsForScore(finalScore, session.maxScore, base, base));

    await prisma.gameSession.update({
      where: { id: session.id },
      data: {
        status: 'SUBMITTED',
        score: finalScore,
        submittedAt: now,
        durationMs: now.getTime() - session.startedAt.getTime()
      }
    });

    if (points > 0) {
      await awardPoints({
        userId: user.id,
        amount: points,
        reason: session.game.type === 'DAILY_CHALLENGE' ? 'DAILY_CHALLENGE' : 'GAME_COMPLETED',
        refType: 'game_session',
        refId: session.id,
        idempotencyKey: `game:${session.id}`,
        boost: true
      });
    }

    // Unlock achievements (idempotent by unique constraint).
    const unlocked: string[] = [];
    const achievements = await prisma.achievement.findMany({
      where: { OR: [{ gameId: session.game.id }, { gameId: null }] }
    });
    for (const a of achievements) {
      const shouldUnlock =
        (a.code === 'first_game') ||
        (a.code === 'perfect_score' && finalScore >= session.maxScore) ||
        (a.code === 'high_score' && finalScore >= a.threshold);
      if (!shouldUnlock) continue;
      try {
        await prisma.userAchievement.create({ data: { userId: user.id, achievementId: a.id } });
        await awardPoints({
          userId: user.id,
          amount: a.points,
          reason: 'GAME_ACHIEVEMENT',
          refType: 'achievement',
          refId: a.id,
          idempotencyKey: `achievement:${user.id}:${a.id}`
        });
        unlocked.push(a.code);
      } catch {
        /* already unlocked */
      }
    }

    // In-app only: a member who plays twenty rounds must not get twenty pushes.
    await notify({
      userId: user.id,
      type: 'SYSTEM',
      title: `أنهيت ${session.game.titleAr}`,
      body: `النتيجة ${finalScore}/${session.maxScore} — +${points} نقطة`,
      link: '/games',
      urgency: 'silent'
    });

    return ok({ score: finalScore, maxScore: session.maxScore, pointsAwarded: points, unlocked });
  } catch (e) {
    return handleError(e);
  }
}
