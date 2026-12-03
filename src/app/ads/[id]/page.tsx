'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api, money, fmt, ago, ApiClientError } from '@/lib/client';

type Campaign = {
  id: string;
  name: string;
  companyName: string;
  objective: string;
  status: string;
  placement: string;
  budgetCents: number;
  spentCents: number;
  cpmCents: number;
  cpcCents: number;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  reviewNote: string | null;
  creatives: { id: string; headline: string; mediaUrl: string; type: string; active: boolean }[];
  advertiser: { companyName: string; verified: boolean } | null;
};

type Report = {
  impressions: number;
  qualifiedViews: number;
  clicks: number;
  ctr: number;
  billedCents: number;
  budgetCents: number;
  remainingCents: number;
};

const STATUS_AR: Record<string, string> = {
  DRAFT: 'مسودة',
  PENDING_REVIEW: 'بانتظار المراجعة',
  ACTIVE: 'نشطة',
  PAUSED: 'موقوفة',
  COMPLETED: 'مكتملة',
  REJECTED: 'مرفوضة'
};

export default function CampaignReportPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const [data, setData] = useState<{ campaign: Campaign; report: Report } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    api<{ campaign: Campaign; report: Report }>(`/api/ads/campaigns/${id}`)
      .then(setData)
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل تقرير الحملة'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <main className="container-fx py-16"><div className="skeleton h-40 w-full" /></main>;
  if (error || !data)
    return (
      <main className="container-fx py-16 text-center">
        <p className="text-red-300">{error || 'الحملة غير موجودة'}</p>
        <Link href="/ads" className="btn btn-ghost mt-6">العودة إلى الإعلانات</Link>
      </main>
    );

  const { campaign, report } = data;
  const spendPct = campaign.budgetCents ? Math.min(100, Math.round((campaign.spentCents / campaign.budgetCents) * 100)) : 0;

  return (
    <main className="container-fx py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/ads" className="text-sm text-gold-400 hover:underline">← الإعلانات</Link>
          <h1 className="heading mt-2 text-2xl sm:text-3xl">{campaign.name}</h1>
          <p className="muted mt-1 text-sm">
            {campaign.advertiser?.companyName || campaign.companyName}
            {campaign.advertiser?.verified && <span className="chip-gold mr-2">موثّق</span>}
          </p>
        </div>
        <span className="chip chip-gold">{STATUS_AR[campaign.status] || campaign.status}</span>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="مرات الظهور" value={fmt(report.impressions)} />
        <Stat label="مشاهدات مؤهّلة" value={fmt(report.qualifiedViews)} />
        <Stat label="النقرات" value={fmt(report.clicks)} />
        <Stat label="نسبة النقر (CTR)" value={`${report.ctr}%`} />
        <Stat label="الميزانية" value={money(campaign.budgetCents, 'EGP', 'ar-EG')} />
        <Stat label="المصروف" value={money(campaign.spentCents, 'EGP', 'ar-EG')} />
        <Stat label="المُفوتر" value={money(report.billedCents, 'EGP', 'ar-EG')} />
        <Stat label="المتبقي" value={money(report.remainingCents, 'EGP', 'ar-EG')} />
      </section>

      <section className="panel mt-6 p-5">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="muted">استهلاك الميزانية</span>
          <span className="gold-text font-semibold">{spendPct}%</span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full bg-ink-700">
          <div className="h-full bg-gold-sheen" style={{ width: `${spendPct}%` }} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div><span className="muted">CPM</span><div className="font-semibold">{money(campaign.cpmCents, 'EGP', 'ar-EG')}</div></div>
          <div><span className="muted">CPC</span><div className="font-semibold">{money(campaign.cpcCents, 'EGP', 'ar-EG')}</div></div>
          <div><span className="muted">الموضع</span><div className="font-semibold">{campaign.placement}</div></div>
          <div><span className="muted">أُنشئت</span><div className="font-semibold">{ago(campaign.createdAt)}</div></div>
        </div>
        {campaign.reviewNote && (
          <p className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
            ملاحظة المراجعة: {campaign.reviewNote}
          </p>
        )}
      </section>

      <section className="mt-6">
        <h2 className="heading mb-3 text-xl">التصاميم الإعلانية</h2>
        {campaign.creatives.length === 0 ? (
          <p className="muted text-sm">لا توجد تصاميم بعد. أضِف تصميمًا من صفحة الإعلانات.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {campaign.creatives.map((c) => (
              <div key={c.id} className="panel overflow-hidden">
                <div className="aspect-video bg-ink-800">
                  {c.mediaUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.mediaUrl} alt={c.headline} className="h-full w-full object-cover" />
                  ) : null}
                </div>
                <div className="p-3">
                  <p className="font-semibold">{c.headline}</p>
                  <p className="muted mt-1 text-xs">{c.type} · {c.active ? 'نشط' : 'متوقف'}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="muted mt-8 text-xs leading-relaxed">
        تُحتسب المشاهدات المؤهّلة فقط (مشاهدة حقيقية تتجاوز الحد الأدنى للمدة) ولا تُمنح أي مكافآت عن نقرات أو مشاهدات وهمية.
      </p>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel p-4">
      <div className="muted text-xs">{label}</div>
      <div className="mt-1 text-lg font-bold gold-text">{value}</div>
    </div>
  );
}
