'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';
import { Notice, RulesNotice } from '@/components/oracle/Panels';
import type { OracleAudience, OracleCapability } from '@/lib/oracle/types';

type Status = { configured: boolean; provider: string; label: string; model: string; source: string };
type Payload = { status: Status; audience: OracleAudience; capabilities: OracleCapability[] };

const ROUTES = [
  ['POST /api/oracle/chat', 'سؤال للمساعد — إجابة موثّقة بمصادرها'],
  ['GET /api/oracle/conversations', 'المحادثات (بتاعتك، أو الكل للمشرف)'],
  ['POST /api/oracle/conversations/[id]/handoff', 'تحويل لمختص — بيفتح تذكرة حقيقية'],
  ['POST /api/oracle/conversations/[id]/summarise', 'تلخيص المحادثة'],
  ['POST /api/oracle/conversations/[id]/classify', 'تصنيف الشكوى'],
  ['POST /api/oracle/conversations/[id]/translate', 'ترجمة المحادثة (محتاجة مزوّد)'],
  ['POST /api/oracle/analyse', 'تحليل البلاغات / الأداء / الفحص التقني / توزيع المهام'],
  ['GET /api/oracle/knowledge', 'قاعدة المعرفة'],
  ['POST /api/oracle/proposals', 'تسجيل اقتراح بانتظار موافقة'],
  ['POST /api/oracle/proposals/[id]', 'قرار الإدارة العليا على الاقتراح'],
  ['GET /api/oracle/monitor', 'لوحة متابعة المساعد']
];

export default function OracleSettingsPage() {
  const [data, setData] = useState<Payload | null>(null);

  useEffect(() => {
    api<Payload>('/api/oracle/chat')
      .then(setData)
      .catch(() => setData(null));
  }, []);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="panel p-4">
        <h2 className="heading mb-3 text-base">مزوّد الذكاء الاصطناعي</h2>
        {data ? (
          <div className="space-y-2 text-xs text-white/70">
            <p>
              الحالة:{' '}
              <span className={data.status.configured ? 'text-emerald-300' : 'text-amber-300'}>
                {data.status.configured ? `مُعد — ${data.status.label}` : 'مش مُعد'}
              </span>
            </p>
            <p>
              الموديل: <span dir="ltr">{data.status.model || '—'}</span>
            </p>
            <p>
              المصدر:{' '}
              {data.status.source === 'database' ? 'قاعدة البيانات (قابل للتغيير بدون نشر)' : data.status.source === 'env' ? 'متغيرات البيئة' : 'مفيش مفتاح'}
            </p>
            <p className="text-[11px] text-white/45">
              الإعداد الفعلي بيتغيّر من صفحة <Link className="text-gold-200 hover:underline" href="/admin/ai">Fortress AI</Link> — نفس المفتاح بيخدم مساعد الأعضاء وORACLE،
              عشان مايبقاش فيه مخزنين لنفس السر.
            </p>
            {!data.status.configured && (
              <Notice tone="warn">
                من غير مفتاح: ORACLE بيجاوب من قاعدة المعرفة فقط، والترجمة بتقول إنها غير متاحة. مفيش إجابة ملفّقة بديلة.
              </Notice>
            )}
          </div>
        ) : (
          <div className="skeleton h-20 w-full" />
        )}
        <div className="mt-4">
          <RulesNotice />
        </div>
      </section>

      <section className="panel p-4">
        <h2 className="heading mb-3 text-base">اللي المساعد بيقدر يعمله</h2>
        <ul className="space-y-1.5 text-[11px] leading-relaxed text-white/65">
          {(data?.capabilities ?? []).map((c) => (
            <li key={c.key} className="flex gap-2">
              <span aria-hidden="true" className={c.performsAction ? 'text-amber-300' : 'text-emerald-300'}>
                {c.performsAction ? '◆' : '•'}
              </span>
              <span>
                {c.ar} <span className="text-white/30" dir="ltr">({c.where})</span>
                {c.performsAction && <span className="text-amber-300/80"> — بيتطلب تأكيد بشري</span>}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel p-4 lg:col-span-2">
        <h2 className="heading mb-3 text-base">الواجهات (API)</h2>
        <ul className="grid gap-1 text-[11px] text-white/65 sm:grid-cols-2">
          {ROUTES.map(([route, what]) => (
            <li key={route} className="flex flex-wrap items-baseline gap-2 border-b border-white/5 pb-1">
              <code className="text-gold-200" dir="ltr">
                {route}
              </code>
              <span className="text-white/45">{what}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
