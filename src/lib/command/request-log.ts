import { Prisma } from '@prisma/client';
import { headers } from 'next/headers';
import { prisma } from '../db';

/**
 * Per-route request counters, one row per route per hour.
 *
 * Recording is best-effort by design: a request that already succeeded must
 * still succeed when this insert dies, so every failure here is swallowed and
 * nothing on the response path waits for it.
 */

const HOUR_MS = 60 * 60 * 1000;

export function hourStart(at: Date = new Date()): Date {
  return new Date(Math.floor(at.getTime() / HOUR_MS) * HOUR_MS);
}

export async function recordRequest(input: {
  route: string;
  hour: Date;
  durationMs: number;
  failed: boolean;
}): Promise<void> {
  const route = input.route.slice(0, 120);
  const ms = Math.max(0, Math.min(600_000, Math.round(input.durationMs)));
  try {
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO "RequestMetric" (id, route, "hourStart", count, "totalMs", "maxMs", errors)
      VALUES (${'rm_' + route + '_' + input.hour.getTime()}, ${route}, ${input.hour}, 1, ${ms}, ${ms}, ${input.failed ? 1 : 0})
      ON CONFLICT (route, "hourStart") DO UPDATE
        SET count = "RequestMetric".count + 1,
            "totalMs" = "RequestMetric"."totalMs" + ${ms},
            "maxMs" = GREATEST("RequestMetric"."maxMs", ${ms}),
            errors = "RequestMetric".errors + ${input.failed ? 1 : 0}
    `);
  } catch {
    // Metrics never break a request.
  }
}

/**
 * Called from the response helpers. Reads the route and start time the
 * middleware stamped, and returns immediately: the write happens on a floating
 * promise whose failures are already caught inside recordRequest.
 */
export function noteRequest(failed: boolean): void {
  try {
    const h = headers();
    const route = h.get('x-fortress-route');
    if (!route) return;
    const started = Number(h.get('x-fortress-start'));
    const durationMs = Number.isFinite(started) && started > 0 ? Date.now() - started : 0;
    void recordRequest({ route, hour: hourStart(), durationMs, failed });
  } catch {
    // Never on the response path.
  }
}
