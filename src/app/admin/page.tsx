'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAdminData, AdminHeading, State } from '@/components/admin/AdminUI';
import { api, money, fmt } from '@/lib/client';

type Stats = {
  users: number;
  creators: number;
  videos: number;
  pendingReports: number;
  activeCampaigns: number;
  pendingEarningsCents: number;
  gameSessions: number;
  openTickets: number;
};

type Me = { user: { role: string; isRoot?: boolean; permissions?: string[] } | null };

const ICON = {
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm14 14v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  badge: 'M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Zm-3 10 2 2 4-4',
  coins: 'M12 3v18M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  video: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm4 4v8l6-4-6-4Z',
  flag: 'M4 21V4h11l-1.5 4L15 12H4m0 0v9',
  megaphone: 'M3 11v2a1 1 0 0 0 1 1h2l4 4V6L6 10H4a1 1 0 0 0-1 1Zm12-5a6 6 0 0 1 0 12M17 4a10 10 0 0 1 0 16',
  chart: 'M4 20V10m5 10V4m5 16v-7m5 7V8',
  card: 'M3 7h18v10H3V7Zm0 4h18M7 15h3',
  wallet: 'M3 7h18v12H3V7Zm0 0 3-3h12l3 3M16 13h2',
  bank: 'M3 10 12 3l9 7M5 10v9m4-9v9m6-9v9m4-9v9M3 21h18',
  send: 'M4 12 20 4l-6 16-3-6-7-2Z',
  robot: 'M12 3v3M7 9h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Zm2 5h.01M15 14h.01M9 19v2m6-2v2',
  ticket: 'M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2 2 2 0 0 0 0 4 2 2 0 0 1 0 4 2 2 0 0 1-2 2H5a2 2 0 0 1-2-2 2 2 0 0 0 0-4 2 2 0 0 1 0-4Zm9-2v12',
  shield: 'M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  cog: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7.5 7.5 0 0 0-2-1.2L14.6 3h-4l-.4 2.4a7.5 7.5 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5a7.4 7.4 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1a7.5 7.5 0 0 0 2 1.2l.4 2.4h4l.4-2.4a7.5 7.5 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z',
  download: 'M12 3v12m0 0 4-4m-4 4-4-4M5 21h14'
} as const;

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
  { href: '/admin/balance', label: 'إضافة رصيد', desc: 'تعديل أرصدة المستخدمين', icon: ICON.coins, perm: 'users.read', tone: 'gold' },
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
  { href: '/admin/staff', label: 'الموظفون', desc: 'فريق العمل والصلاحيات', icon: ICON.shield, perm: 'staff.manage' },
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
  const [me, setMe] = useState<Me['user']>(null);

  useEffect(() => {
    api<Me>('/api/auth/me')
      .then((r) => setMe(r.user))
      .catch(() => setMe(null));
  }, []);

  const perms = me?.permissions || [];
  const allowed = (p: string) => Boolean(me?.isRoot) || perms.includes(p);
  const visible = me ? MODULES.filter((m) => allowed(m.perm)) : MODULES;

  const tiles: { label: string; value: string; tone?: string }[] = data
    ? [
        { label: 'المستخدمون', value: fmt(data.users) },
        { label: 'صنّاع المحتوى', value: fmt(data.creators) },
        { label: 'فيديوهات منشورة', value: fmt(data.videos) },
        { label: 'بلاغات مفتوحة', value: fmt(data.pendingReports), tone: 'text-ruby-300' },
        { label: 'حملات نشطة', value: fmt(data.activeCampaigns) },
        { label: 'أرباح معلّقة', value: money(data.pendingEarningsCents), tone: 'text-jade-300' },
        { label: 'جلسات ألعاب', value: fmt(data.gameSessions) },
        { label: 'تذاكر مفتوحة', value: fmt(data.openTickets), tone: 'text-gold-300' }
      ]
    : [];

  return (
    <div className="space-y-6">
      <AdminHeading title="مركز التحكم" subtitle="كل أمر في المنصة على بُعد ضغطة واحدة" />

      <State loading={loading} error={error} />

      {data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {tiles.map((t) => (
            <div key={t.label} className="luxe-flat p-4">
              <div className="text-[11px] text-white/45">{t.label}</div>
              <div className={`mt-1 font-display text-xl font-black ${t.tone || 'gold-text'}`}>{t.value}</div>
            </div>
          ))}
        </div>
      )}

      <div>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="heading text-lg">الوحدات</h2>
          <span className="text-[11px] text-white/35">{visible.length} وحدة متاحة لك</span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((m) => (
            <Link
              key={m.href}
              href={m.href}
              className="group flex items-start gap-3 rounded-2xl border border-white/[0.07] bg-ink-850/60 p-4 transition hover:-translate-y-0.5 hover:border-gold-500/40 hover:bg-gold-500/[0.05]"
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

