'use client';

import Link from 'next/link';
import { AdminHeading, Badge, Panel, State, useAdminData } from '@/components/admin/AdminUI';
import { ago, fmt } from '@/lib/client';

type Insight = {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  rule: string;
  measured: string;
  recommendation: string;
  href: string;
};

type Payload = {
  generatedAt: string;
  insights: Insight[];
  checked: number;
  measurements: Record<string, number>;
};

const TONE: Record<Insight['severity'], 'red' | 'amber' | 'muted'> = { critical: 'red', warning: 'amber', info: 'muted' };
const LABEL: Record<Insight['severity'], string> = { critical: 'عاجل', warning: 'انتباه', info: 'معلومة' };

/**
 * FORTRESS INTELLIGENCE: recommendations as an explicit rule set. Each card
 * prints the rule that produced it, so the logic can be checked and argued with.
 */
export default function AdminIntelligencePage() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/intelligence');

  return (
    <div className="space-y-4">
      <AdminHeading
        title="INTELLIGENCE — التوصيات"
        subtitle="كل توصية هنا مبنية على قاعدة مكتوبة على الكارت، وقياس حقيقي — مفيش صندوق أسود"
        action={data ? <Badge tone="muted">{data.checked} قاعدة اتفحصت</Badge> : undefined}
      />

      <State loading={loading} error={error} />

      {data && data.insights.length === 0 && (
        <Panel className="border-emerald-500/25">
          <p className="text-sm font-semibold text-emerald-200">مفيش إشارات دلوقتي</p>
          <p className="mt-1 text-xs text-white/50">كل القواعد اتفحصت وكلها تحت الحد. ده مش معناها إن كل حاجة تمام، بس مفيش قاعدة اتخطّت.</p>
        </Panel>
      )}

      {data && data.insights.length > 0 && (
        <div className="grid gap-3 lg:grid-cols-2">
          {data.insights.map((i) => (
            <Panel key={i.id} className={i.severity === 'critical' ? 'border-red-500/30' : i.severity === 'warning' ? 'border-amber-500/25' : ''}>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold">{i.title}</h3>
                <Badge tone={TONE[i.severity]}>{LABEL[i.severity]}</Badge>
              </div>
              <p className="mt-2 text-lg font-bold text-gold-300" dir="auto">{i.measured}</p>
              <p className="mt-2 text-[11px] leading-relaxed text-white/50"><span className="text-white/35">القاعدة: </span>{i.rule}</p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-white/60">{i.recommendation}</p>
              <Link href={i.href} className="btn btn-ghost mt-3 h-8 px-2.5 text-[11px]">افتح الصفحة</Link>
            </Panel>
          ))}
        </div>
      )}

      {data && (
        <Panel>
          <h3 className="mb-2 text-sm font-semibold text-white/80">القياسات اللي القواعد بتقراها</h3>
          <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3 lg:grid-cols-5">
            {Object.entries(data.measurements).map(([key, value]) => (
              <div key={key} className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                <p className="text-[10px] text-white/40" dir="ltr">{key}</p>
                <p className="mt-0.5 text-base font-bold text-white/85" dir="ltr">{fmt(value)}</p>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-white/30">اتحسب في {ago(data.generatedAt)}. إعادة تحميل الصفحة بتعيد الحساب.</p>
        </Panel>
      )}
    </div>
  );
}
