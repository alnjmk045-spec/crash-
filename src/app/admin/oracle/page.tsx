'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';
import { ChatPanel } from '@/components/oracle/ChatPanel';
import { RulesNotice } from '@/components/oracle/Panels';
import { ErrorState } from '@/components/oracle/States';
import { ERROR_STATES } from '@/lib/oracle/states';
import type { OracleAudience, OracleCapability } from '@/lib/oracle/types';

type Me = { audience: OracleAudience; audiences: OracleAudience[]; capabilities: OracleCapability[] };

export default function OracleHomePage() {
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    api<Me>('/api/oracle/chat')
      .then((r) => {
        setMe(r);
        setError(null);
      })
      .catch(() => setError('تعذّر تحميل حالة المساعد'));
  }, []);

  useEffect(load, [load]);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <section className="panel p-4">
        <h2 className="heading mb-3 text-lg">اسأل ORACLE</h2>
        {error && (
          <div className="mb-3">
            <ErrorState copy={ERROR_STATES.chat} detail={error} onRetry={load} compact />
          </div>
        )}
        {me ? (
          <ChatPanel audience={me.audience} />
        ) : error ? null : (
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
