import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { AccountPageShell } from '@/components/account/AccountPageShell';
import { Empty } from '@/components/community/Empty';
import { auditCategory, auditLabel, formatInTimezone, resolveTimezone, t, type Lang } from '@/lib/account-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Activity log' };

const CATEGORY_LABEL = {
  security: { ar: 'الأمان', en: 'Security' },
  account: { ar: 'الحساب', en: 'Account' },
  content: { ar: 'المحتوى', en: 'Content' },
  money: { ar: 'المعاملات', en: 'Money' },
  other: { ar: 'أخرى', en: 'Other' }
} as const;

export default async function ActivityLogPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/account/activity-log');

  const [profile, events] = await Promise.all([
    prisma.profile.findUnique({ where: { userId: me.id }, select: { timezone: true } }),
    prisma.auditLog.findMany({
      where: { actorId: me.id },
      orderBy: { createdAt: 'desc' },
      take: 60,
      select: { id: true, action: true, targetType: true, createdAt: true }
    })
  ]);
  const timezone = resolveTimezone(profile?.timezone);

  return (
    <AccountPageShell
      lang={lang}
      active="activity-log"
      kicker={t(lang, 'سجل النشاط', 'Activity log')}
      title={t(lang, 'آخر اللي عملته', 'What you have done recently')}
      sub={t(lang, 'الأحداث الحساسة على حسابك، زي الدخول وتغيير الإعدادات.', 'Sensitive events on your account, such as sign-ins and settings changes.')}
    >
      {events.length === 0 ? (
        <Empty
          title={t(lang, 'مفيش نشاط مسجّل لسه.', 'No activity recorded yet.')}
          hint={t(
            lang,
            'السجل بيمتلئ لوحده مع أول دخول أو تغيير في الإعدادات. مش بنعرض أي حاجة مش حقيقية.',
            'The log fills itself with your first sign-in or settings change. Nothing is invented to fill this space.'
          )}
        />
      ) : (
        <ul className="panel divide-y divide-white/[0.07] p-2">
          {events.map((e) => {
            const cat = auditCategory(e.action);
            return (
              <li key={e.id} className="flex flex-wrap items-center gap-2 px-3 py-2.5 text-xs">
                <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-white/45">
                  {t(lang, CATEGORY_LABEL[cat].ar, CATEGORY_LABEL[cat].en)}
                </span>
                <span className="text-white/80">{auditLabel(e.action, lang)}</span>
                {e.targetType ? <span className="text-white/35">· {e.targetType}</span> : null}
                <span className="ms-auto text-white/35">{formatInTimezone(e.createdAt, timezone, lang)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </AccountPageShell>
  );
}
