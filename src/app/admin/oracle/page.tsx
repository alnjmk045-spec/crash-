'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';
import { ChatPanel } from '@/components/oracle/ChatPanel';
import { RulesNotice } from '@/components/oracle/Panels';
import type { OracleAudience, OracleCapability } from '@/lib/oracle/types';

type Me = { audience: OracleAudience; audiences: OracleAudience[]; capabilities: OracleCapability[] };

export default function OracleHomePage() {
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Me>('/api/oracle/chat')
      .then(setMe)
      .catch(() => setError('تعذّر تحميل حالة المساعد'));
  }, []);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <section className="panel p-4">
        <h2 className="heading mb-3 text-lg">اسأل ORACLE</h2>
        {error && <p className="mb-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">{error}</p>}
        {me ? (
          <ChatPanel audience={me.audience} />
        ) : (
          <div className="space-y-2">
            <div className="skeleton h-10 w-full" />
            <div className="skeleton h-10 w-4/5" />
          </div>
        )}
      </section>

      <aside className="space-y-3">
        <RulesNotice />

        <div className="panel p-4">
          <h3 className="mb-2 text-sm font-semibold text-white/80">اللي المساعد بيعمله</h3>
          <ul className="space-y-1.5 text-[11px] leading-relaxed text-white/65">
            {(me?.capabilities ?? []).slice(0, 10).map((c) => (
              <li key={c.key} className="flex gap-2">
                <span aria-hidden="true" className={c.performsAction ? 'text-amber-300' : 'text-emerald-300'}>
                  {c.performsAction ? '◆' : '•'}
                </span>
                <span>
                  {c.ar}
                  {c.performsAction && <span className="text-amber-300/80"> — بيتطلب تأكيد بشري</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="panel p-4 text-[11px] leading-relaxed text-white/60">
          <h3 className="mb-2 text-sm font-semibold text-white/80">أدوات مساعدة</h3>
          <ul className="space-y-1">
            <li>
              <Link className="text-gold-200 hover:underline" href="/admin/oracle/conversations">
                سجل المحادثات والتحويل لمختص
              </Link>
            </li>
            <li>
              <Link className="text-gold-200 hover:underline" href="/admin/oracle/knowledge">
                قاعدة المعرفة
              </Link>
            </li>
            <li>
              <Link className="text-gold-200 hover:underline" href="/admin/oracle/analyse">
                تحليل البلاغات والأداء
              </Link>
            </li>
            <li>
              <Link className="text-gold-200 hover:underline" href="/admin/ai">
                إعدادات مزوّد الذكاء الاصطناعي (/admin/ai)
              </Link>
            </li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
