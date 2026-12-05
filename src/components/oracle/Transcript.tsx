'use client';

import type { ReactNode } from 'react';
import type { OracleTurn } from '@/lib/oracle/types';

/** One conversation, rendered as it was stored. No paraphrasing in the UI. */
export function Transcript({ turns, empty }: { turns: OracleTurn[]; empty?: ReactNode }) {
  if (turns.length === 0) {
    return (
      <>
        {typeof empty === 'string' || empty === undefined ? (
          <p className="muted rounded-xl border border-white/10 bg-white/[0.02] p-4 text-sm">{empty ?? 'مفيش رسائل بعد.'}</p>
        ) : (
          empty
        )}
      </>
    );
  }

  return (
    <ol className="space-y-3">
      {turns.map((t, i) => (
        <li
          key={t.id ?? `${t.role}-${i}`}
          className={
            t.role === 'USER'
              ? 'ms-auto max-w-[85%] rounded-2xl rounded-be-sm border border-gold-500/25 bg-gold-500/[0.07] p-3'
              : 'me-auto max-w-[90%] rounded-2xl rounded-bs-sm border border-white/10 bg-white/[0.03] p-3'
          }
        >
          <div className="mb-1 flex items-center gap-2 text-[10px] text-white/40">
            <span className="font-semibold text-white/60">
              {t.role === 'USER' ? 'المستخدم' : t.role === 'ASSISTANT' ? 'ORACLE' : 'النظام'}
            </span>
            {t.role === 'ASSISTANT' && (
              <span className={t.fallback || !t.model ? 'text-amber-300/80' : 'text-emerald-300/80'}>
                {t.model ? t.model : 'بدون نموذج — قاعدة المعرفة'}
              </span>
            )}
            {t.createdAt && (
              <time className="ms-auto" dateTime={t.createdAt} dir="ltr">
                {new Date(t.createdAt).toLocaleString('en-GB', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}
              </time>
            )}
          </div>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/85">{t.content}</p>
        </li>
      ))}
    </ol>
  );
}
