/**
 * The assistant's own performance board.
 *
 * Honest by construction: every number is counted from the rows ORACLE wrote.
 * "Fallback rate" is the share of answers produced without a live model, which
 * is the single most useful signal that the provider is down or unconfigured.
 * Nothing here is estimated or extrapolated.
 */

import { prisma } from '@/lib/db';

const DAY_MS = 24 * 60 * 60 * 1000;

export type MonitorDay = { day: string; conversations: number; answers: number; fallbacks: number };

export type OracleMonitor = {
  window: number;
  conversations: number;
  answers: number;
  fallbackAnswers: number;
  fallbackRate: number;
  handoffs: number;
  handoffRate: number;
  actionRequests: number;
  avgLatencyMs: number;
  feedbackCount: number;
  avgRating: number | null;
  perDay: MonitorDay[];
  topCited: { title: string; count: number }[];
  modelSplit: { model: string; count: number }[];
};

export function rate(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.round((part / whole) * 1000) / 1000;
}

export async function collectMonitor(days = 14): Promise<OracleMonitor> {
  const since = new Date(Date.now() - days * DAY_MS);

  const [conversations, messages, feedback] = await Promise.all([
    prisma.oracleConversation.findMany({
      where: { createdAt: { gte: since } },
      select: { id: true, status: true, createdAt: true },
      take: 5000
    }),
    prisma.oracleMessage.findMany({
      where: { createdAt: { gte: since } },
      select: { role: true, model: true, latencyMs: true, grounded: true, createdAt: true, conversationId: true },
      orderBy: { createdAt: 'desc' },
      take: 5000
    }),
    prisma.oracleFeedback.findMany({ where: { createdAt: { gte: since } }, select: { rating: true } })
  ]);

  const answers = messages.filter((m) => m.role === 'ASSISTANT');
  const fallbackAnswers = answers.filter((m) => !m.model).length;
  const handoffs = conversations.filter((c) => c.status === 'HANDED_OFF').length;

  const latencies = answers.map((m) => m.latencyMs).filter((v): v is number => typeof v === 'number' && v >= 0);
  const avgLatencyMs = latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : 0;

  const actionRequests = answers.filter((m) => {
    const g = m.grounded as { actionRequest?: unknown } | null;
    return Boolean(g && Array.isArray(g.actionRequest) && g.actionRequest.length > 0);
  }).length;

  const perDayMap = new Map<string, MonitorDay>();
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(Date.now() - i * DAY_MS).toISOString().slice(0, 10);
    perDayMap.set(day, { day, conversations: 0, answers: 0, fallbacks: 0 });
  }
  for (const c of conversations) {
    const key = c.createdAt.toISOString().slice(0, 10);
    const row = perDayMap.get(key);
    if (row) row.conversations += 1;
  }
  for (const a of answers) {
    const key = a.createdAt.toISOString().slice(0, 10);
    const row = perDayMap.get(key);
    if (row) {
      row.answers += 1;
      if (!a.model) row.fallbacks += 1;
    }
  }

  const cited = new Map<string, number>();
  for (const a of answers) {
    const g = a.grounded as { citations?: { title?: string }[] } | null;
    for (const c of g?.citations ?? []) {
      if (!c?.title) continue;
      cited.set(c.title, (cited.get(c.title) ?? 0) + 1);
    }
  }

  const modelSplit = new Map<string, number>();
  for (const a of answers) {
    const key = a.model || 'بدون نموذج (قاعدة المعرفة)';
    modelSplit.set(key, (modelSplit.get(key) ?? 0) + 1);
  }

  const ratings = feedback.map((f) => f.rating);
  const avgRating = ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null;

  return {
    window: days,
    conversations: conversations.length,
    answers: answers.length,
    fallbackAnswers,
    fallbackRate: rate(fallbackAnswers, answers.length),
    handoffs,
    handoffRate: rate(handoffs, conversations.length),
    actionRequests,
    avgLatencyMs,
    feedbackCount: ratings.length,
    avgRating,
    perDay: [...perDayMap.values()],
    topCited: [...cited.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([title, count]) => ({ title, count })),
    modelSplit: [...modelSplit.entries()].sort((a, b) => b[1] - a[1]).map(([model, count]) => ({ model, count }))
  };
}
