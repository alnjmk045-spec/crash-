import { prisma } from './db';
import { notify } from './notify';
import { boundaryDue, cairoClock, cairoMidnightUtc } from './shift';

/**
 * Shift start/end notifications (owner decision, 2026-12-03): staff get a
 * notification when their working hours start and when they end.
 *
 * Vercel Hobby runs cron only once a day, so this sweep is driven by live
 * traffic: /api/presence runs it at most once every few minutes (plus the
 * daily cron). A boundary stays "due" for SWEEP_WINDOW_MIN so a quiet period
 * delays a notification instead of dropping it, and a same-day dedupe on the
 * title keeps it to exactly one send per boundary per day.
 */
export const SWEEP_WINDOW_MIN = 60;
const THROTTLE_KEY = 'shiftSweep:lastRun';
const THROTTLE_MS = 5 * 60_000;

function fmtT(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}

export async function runShiftBoundarySweep(now: Date = new Date()): Promise<{ sent: number }> {
  const shifts = await prisma.staffShift.findMany({
    where: { active: true },
    include: { user: { select: { id: true, status: true, staff: { select: { active: true } } } } }
  });
  if (shifts.length === 0) return { sent: 0 };

  const { day, minutes } = cairoClock(now);
  const midnight = cairoMidnightUtc(now);
  let sent = 0;

  for (const shift of shifts) {
    if (shift.user.status !== 'ACTIVE' || shift.user.staff?.active === false) continue;
    const boundary = boundaryDue(shift, day, minutes, SWEEP_WINDOW_MIN);
    if (!boundary) continue;
    const title = boundary === 'start' ? '🟢 بدأ وقت العمل' : '🔔 انتهى وقت العمل';
    const already = await prisma.notification.findFirst({
      where: { userId: shift.userId, title: { startsWith: title }, createdAt: { gte: midnight } },
      select: { id: true }
    });
    if (already) continue;
    const delivered = await notify({
      userId: shift.userId,
      type: 'SYSTEM',
      title,
      body:
        boundary === 'start'
          ? [
              'مرحبًا بك في شفت جديد ضمن فريق FORTRESS V3.0.',
              '',
              'بدأت الآن ساعات عملك الرسمية:',
              `🕒 ${fmtT(shift.startMin)} – ${fmtT(shift.endMin)} بتوقيت القاهرة`,
              '',
              'لوحة الموظفين متاحة الآن، وإشعارات الدعم والمتابعة مفعّلة.',
              '',
              'يرجى الالتزام بمهامك ومتابعة القسم المسؤول عنه طوال فترة العمل.',
              '',
              'نتمنى لك شفتًا موفقًا ومليئًا بالإنجازات. 💛',
              '',
              'ملاحظة: تختلف مواعيد بداية ونهاية الشفت حسب جدول العمل المحدد لكل موظف.'
            ].join('\n')
          : [
              'نشكرك على مجهودك والتزامك خلال شفت اليوم. انتهت ساعات عملك الرسمية، ونرجو منك تسجيل الانصراف من خلال صفحة التقارير اليومية لضمان توثيق ساعات عملك بشكل صحيح.',
              '',
              'نتمنى لك وقتًا سعيدًا وراحة مستحقة. 💛'
            ].join('\n'),
      link: '/admin/daily',
      awaitTelegram: true
    }).catch(() => null);
    if (delivered) sent += 1;
  }
  return { sent };
}

/** Runs the sweep at most once every few minutes, whoever the caller is. */
export async function runShiftBoundarySweepThrottled(now: Date = new Date()): Promise<void> {
  try {
    const marker = await prisma.setting.findUnique({ where: { key: THROTTLE_KEY } });
    const lastRun = marker ? Date.parse(String((marker.value as string) ?? '')) : 0;
    if (Number.isFinite(lastRun) && now.getTime() - lastRun < THROTTLE_MS) return;
    const iso = now.toISOString();
    await prisma.setting.upsert({
      where: { key: THROTTLE_KEY },
      create: { key: THROTTLE_KEY, value: iso },
      update: { value: iso }
    });
    await runShiftBoundarySweep(now);
  } catch {
    /* the sweep must never break the caller */
  }
}
