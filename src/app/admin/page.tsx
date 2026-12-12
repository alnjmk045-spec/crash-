'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAdminData, AdminHeading, State } from '@/components/admin/AdminUI';
import { BarChart, Sparkline, type Point } from '@/components/admin/AdminChart';
import { api, money, fmt } from '@/lib/client';

type Stats = {
  users: number;
  creators: number;
  videos: number;
  pendingReports: number;
  activeCampaigns: number;
  /** Absent entirely for a staffer without earnings.read. One row per currency. */
  pendingEarnings?: { currency: string; cents: number }[];
  gameSessions: number;
  openTickets: number;
  /** The real population, demo rows excluded. Returned to the owner only. */
  realUsers?: number;
};

type Me = { user: { role: string; isRoot?: boolean; permissions?: string[] } | null };

import { ICON } from '@/components/admin/nav';

type Module = {
  href: string;
  label: string;
  desc: string;
  icon: string;
  perm: string;
  tone?: 'gold' | 'jade' | 'ruby' | 'sapphire';
};

const MODULES: Module[] = [
  { href: '/admin/alerts', label: 'مركز التنبيهات', desc: 'كل ما يحتاج تدخّلك الآن', icon: ICON.bell, perm: 'users.read', tone: 'ruby' },
  { href: '/admin/users', label: 'المستخدمون', desc: 'بحث، حظر، أدوار، صلاحيات', icon: ICON.users, perm: 'users.read' },
  { href: '/admin/verifications', label: 'توثيق الحسابات', desc: 'مراجعة طلبات التوثيق', icon: ICON.badge, perm: 'users.read' },
  { href: '/admin/balance', label: 'إضافة رصيد', desc: 'تعديل أرصدة المستخدمين', icon: ICON.coins, perm: 'users.write', tone: 'gold' },
  { href: '/admin/videos', label: 'الفيديوهات', desc: 'مراجعة، حذف، تثبيت', icon: ICON.video, perm: 'videos.read' },
  { href: '/admin/reports', label: 'البلاغات', desc: 'بلاغات المحتوى والمستخدمين', icon: ICON.flag, perm: 'reports.read', tone: 'ruby' },
  { href: '/admin/campaigns', label: 'الحملات', desc: 'حملات المعلنين والمواضع', icon: ICON.megaphone, perm: 'ads.read' },
  { href: '/admin/revenue', label: 'الإيرادات', desc: 'تقارير الدخل والإعلانات', icon: ICON.chart, perm: 'settings.read', tone: 'jade' },
  { href: '/admin/orders', label: 'طلبات الاشتراك', desc: 'مدفوعات وباقات', icon: ICON.card, perm: 'settings.read' },
  { href: '/admin/earnings', label: 'الأرباح', desc: 'أرباح المبدعين', icon: ICON.wallet, perm: 'earnings.read', tone: 'jade' },
  { href: '/admin/payouts', label: 'طلبات الصرف', desc: 'مراجعة وتحويل الأموال', icon: ICON.bank, perm: 'payouts.review', tone: 'gold' },
  { href: '/admin/broadcast', label: 'إشعارات جماعية', desc: 'بث إشعار لكل المستخدمين', icon: ICON.send, perm: 'users.read' },
  { href: '/admin/autopilot', label: 'الطيار الآلي', desc: 'أتمتة المهام الدورية', icon: ICON.robot, perm: 'users.read', tone: 'sapphire' },
  { href: '/admin/tickets', label: 'تذاكر الدعم', desc: 'محادثات محوّلة من الـ AI', icon: ICON.ticket, perm: 'support.read' },
  { href: '/admin/staff', label: 'الموظفون ومواعيد العمل', desc: 'فريق العمل وجدولة مواعيد الحسابات', icon: ICON.shield, perm: 'staff.shifts' },
  { href: '/admin/ai', label: 'Fortress AI', desc: 'المزوّد والموديل والمفتاح واختبار الاتصال', icon: ICON.robot, perm: 'settings.read', tone: 'sapphire' },
  { href: '/admin/audit', label: 'سجل العمليات', desc: 'كل إجراء إداري موثّق', icon: ICON.list, perm: 'audit.read' },
  { href: '/admin/settings', label: 'الإعدادات', desc: 'خصائص المنصة والأمان', icon: ICON.cog, perm: 'settings.read' },
  { href: '/admin/games', label: 'الألعاب والجولات', desc: 'جولات ومراهنات ودفعات لكل لعبة', icon: ICON.video, perm: 'games.read' },
  { href: '/admin/casino', label: 'تحليل الكازينو', desc: 'الرهانات، الدفعات، الهامش، RTP', icon: ICON.chart, perm: 'games.read', tone: 'jade' },
  { href: '/admin/providers', label: 'المزوّدون', desc: 'حالة المزوّد، المزامنة، السجل', icon: ICON.shield, perm: 'games.read' },
  { href: '/admin/sports', label: 'الرياضة', desc: 'الأحداث والأودز والتسوية', icon: ICON.flag, perm: 'games.read' },
  { href: '/admin/vip', label: 'عضوية VIP', desc: 'المستويات والمزايا والمضاعفات', icon: ICON.badge, perm: 'users.read', tone: 'gold' },
  { href: '/admin/wallets', label: 'المحافظ', desc: 'أربعة دفاتر مستقلة وتعديل إداري', icon: ICON.wallet, perm: 'users.read' },
  { href: '/admin/transactions', label: 'المعاملات', desc: 'حركات المحافظ ودفتر النقاط', icon: ICON.list, perm: 'users.read' },
  { href: '/admin/withdrawals', label: 'طلبات السحب', desc: 'قراءة فقط — السحب الحقيقي معطّل', icon: ICON.bank, perm: 'payouts.review', tone: 'gold' },
  { href: '/admin/security', label: 'الأمان', desc: 'الجلسات، الأجهزة، محاولات الدخول', icon: ICON.shield, perm: 'audit.read', tone: 'ruby' },
  { href: '/download', label: 'تطبيق الأندرويد', desc: 'رابط التحميل والمشاركة', icon: ICON.download, perm: 'users.read' }
];

const TONE: Record<string, string> = {
  gold: 'border-gold-500/30 bg-gold-500/[0.07] text-gold-300',
  jade: 'border-jade-400/30 bg-jade-400/[0.07] text-jade-300',
  ruby: 'border-ruby-500/30 bg-ruby-500/[0.07] text-ruby-300',
  sapphire: 'border-sapphire-400/30 bg-sapphire-400/[0.07] text-sapphire-300'
};

export default function AdminHome() {
  const { data, loading, error } = useAdminData<Stats>('/api/admin/stats');
  const overview = useAdminData<{ signups: Point[]; views: Point[]; tickets: Point[] }>('/api/admin/overview');
  const queues = useAdminData<{
    queues: { payouts: number; tickets: number; reports: number; verifications: number; campaigns: number; drafts: number };
  }>('/api/admin/alerts');
  const [me, setMe] = useState<Me['user']>(null);

  useEffect(() => {
    api<Me>('/api/auth/me')
      .then((r) => setMe(r.user))
      .catch(() => setMe(null));
  }, []);

  const perms = me?.permissions || [];
  const allowed = (p: string) => Boolean(me?.isRoot) || perms.includes(p);
  const visible = me ? MODULES.filter((m) => allowed(m.perm)) : MODULES;

  const tiles: { label: string; value: string; tone?: string; spark?: Point[] }[] = data
    ? [
        { label: 'المستخدمون', value: fmt(data.users), spark: overview.data?.signups },
        ...(typeof data.realUsers === 'number'
          ? [{ label: 'أعضاء حقيقيون (بدون حسابات العرض)', value: fmt(data.realUsers), tone: 'text-jade-300' }]
          : []),
        { label: 'صنّاع المحتوى', value: fmt(data.creators) },
        { label: 'فيديوهات منشورة', value: fmt(data.videos) },
        { label: 'بلاغات مفتوحة', value: fmt(data.pendingReports), tone: 'text-ruby-300' },
        { label: 'حملات نشطة', value: fmt(data.activeCampaigns) },
        ...(data.pendingEarnings
          ? [{
              label: 'أرباح معلّقة',
              value: data.pendingEarnings.length > 1
                ? 'عملات مختلفة'
                : money(data.pendingEarnings[0]?.cents ?? 0, data.pendingEarnings[0]?.currency ?? 'EGP'),
              tone: 'text-jade-300'
            }]
          : []),
        { label: 'جلسات ألعاب', value: fmt(data.gameSessions) },
        { label: 'تذاكر مفتوحة', value: fmt(data.openTickets), tone: 'text-gold-300', spark: overview.data?.tickets }
      ]
    : [];

  return (
    <div className="space-y-6">
      <AdminHeading title="مركز التحكم" subtitle="كل أمر في المنصة على بُعد ضغطة واحدة" />

      <State loading={loading} error={error} />

      {queues.data && (
        (() => {
          const rows = [
            { label: 'طلبات صرف', n: queues.data.queues.payouts, href: '/admin/payouts' },
            { label: 'تذاكر مفتوحة', n: queues.data.queues.tickets, href: '/admin/tickets' },
            { label: 'بلاغات', n: queues.data.queues.reports, href: '/admin/reports' },
            { label: 'توثيق', n: queues.data.queues.verifications, href: '/admin/verifications' },
            { label: 'حملات للمراجعة', n: queues.data.queues.campaigns, href: '/admin/campaigns' },
            { label: 'بوستات للمراجعة', n: queues.data.queues.drafts, href: '/admin/videos?status=DRAFT' }
          ];
          // Six chips each reading "0" is a screen of noise above the numbers
          // that do mean something. Empty queues fold into one line.
          const waiting = rows.filter((q) => q.n > 0);
          if (waiting.length === 0) {
            return (
              <Link href="/admin/alerts" className="panel flex items-center justify-between px-3 py-2.5 text-sm transition hover:border-gold-500/40">
                <span className="text-white/60">مفيش حاجة مستنية من الطوابير الستة</span>
                <span className="text-[11px] text-white/35">مركز التنبيهات ←</span>
              </Link>
            );
          }
          return (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {waiting.map((q) => (
                <Link key={q.label} href={q.href} className="panel flex items-center justify-between px-3 py-2.5 text-sm ring-1 ring-gold-500/30 transition hover:border-gold-500/40">
                  <span className="text-white/70">{q.label}</span>
                  <span className="font-display text-lg font-black text-gold-300">{q.n}</span>
                </Link>
              ))}
            </div>
          );
        })()
      )}

      {data && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          {tiles.map((t) => (
            <div key={t.label} className="fx-stat fx-rise p-3 text-start sm:p-4">
              <div className="text-[10px] leading-tight text-white/45 sm:text-[11px]">{t.label}</div>
              <div className={`mt-1 font-display text-lg font-black sm:text-xl ${t.tone || 'gold-text'}`}>{t.value}</div>
              {t.spark && t.spark.some((p) => p.value > 0) && <Sparkline data={t.spark} className="mt-2" />}
            </div>
          ))}
        </div>
      )}

      {overview.data && (
        <div className="grid gap-3 lg:grid-cols-3">
          <BarChart data={overview.data.signups} title="تسجيلات جديدة" />
          <BarChart data={overview.data.views} title="مشاهدات مؤهلة" tone="jade" />
          <BarChart data={overview.data.tickets} title="تذاكر دعم جديدة" tone="sapphire" />
        </div>
      )}

      <div>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="fx-kicker text-lg"><span aria-hidden="true">◆</span>الوحدات</h2>
          <span className="text-[11px] text-white/35">{visible.length} وحدة متاحة لك</span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((m) => (
            <Link
              key={m.href}
              href={m.href}
              className="fx-card group flex items-start gap-3 transition hover:-translate-y-0.5"
            >
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${TONE[m.tone || 'gold']}`}>
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d={m.icon} />
                </svg>
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-white transition group-hover:text-gold-200">{m.label}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-white/40">{m.desc}</span>
              </span>
              <span className="ms-auto shrink-0 self-center text-white/20 transition group-hover:text-gold-400">→</span>
            </Link>
          ))}
        </div>
      </div>

      <div className="luxe-flat p-4 text-[11.5px] leading-relaxed text-white/45">
        العمليات المالية الحساسة (تحويل الأرباح إلى «قابل للصرف» أو «مدفوع») تُسجَّل في سجل العمليات، ويمكن للمالك تأكيد
        الدفع مباشرة أو طلب موافقة موظف ثانٍ. كل إجراء إداري يُوثَّق في{' '}
        <Link href="/admin/audit" className="text-gold-400 hover:text-gold-200">سجل العمليات</Link>.
      </div>
    </div>
  );
}

