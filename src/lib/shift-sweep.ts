import { prisma } from './db';
import { notify } from './notify';
import { boundaryDue, cairoClock, cairoMidnightUtc } from './shift';

const cairoDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' });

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
export const SWEEP_WINDOW_MIN = 180;
/** A boundary later than this is sent with a "late" line carrying the time it was due. */
const LATE_NOTE_AFTER_MIN = 10;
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
    // Atomic claim: one row per staff member, boundary and Cairo day. The unique key makes a second,
    // concurrent sweep fail here instead of sending a duplicate.
    const dueMin = boundary === 'start' ? shift.startMin : shift.endMin;
    const lateMin = (minutes - dueMin + 1440) % 1440;
    const dueAt = new Date(now.getTime() - lateMin * 60_000);
    const claimDay = cairoDay.format(dueAt);
    const already = await prisma.notification.findFirst({
      where: { userId: shift.userId, title: { startsWith: title }, createdAt: { gte: midnight } },
      select: { id: true }
    });
    if (already) continue;
    try {
      await prisma.shiftAlertClaim.create({ data: { userId: shift.userId, boundary, day: claimDay } });
    } catch {
      continue; // another sweep already claimed this alert
    }
    const lateLine =
      lateMin > LATE_NOTE_AFTER_MIN ? `\n\n⏱️ تنبيه متأخر: كان موعده الساعة ${fmtT(dueMin)} بتوقيت القاهرة.` : '';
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
            ].join('\n') + lateLine
          : [
              'نشكرك على مجهودك والتزامك خلال شفت اليوم. انتهت ساعات عملك الرسمية، ونرجو منك تسجيل الانصراف من خلال صفحة التقارير اليومية لضمان توثيق ساعات عملك بشكل صحيح.',
              '',
              'نتمنى لك وقتًا سعيدًا وراحة مستحقة. 💛'
            ].join('\n') + lateLine,
      link: '/admin/daily',
      awaitTelegram: true
    }).catch(() => null);
    if (!delivered) {
      // Nothing was created: free the claim so the next sweep can retry inside the window.
      await prisma.shiftAlertClaim.deleteMany({ where: { userId: shift.userId, boundary, day: claimDay } }).catch(() => null);
    }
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
