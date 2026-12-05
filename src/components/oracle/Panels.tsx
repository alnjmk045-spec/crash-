'use client';

import type { ReactNode } from 'react';
import type { OracleFact } from '@/lib/oracle/types';

/** The three rules the owner set for this feature, stated where people see them. */
export const ORACLE_RULES_AR = [
  'بيستخدم مزوّد ذكاء اصطناعي حقيقي لما المفتاح يكون مُعد.',
  'مبيقولش أبدًا إنه نفّذ إجراء هو ما نفّذهوش.',
  'مبيغيّرش رصيد ومبينفّذش أي عملية حساسة من غير صلاحية وموافقة.'
];

export function RulesNotice() {
  return (
    <div className="rounded-2xl border border-gold-500/20 bg-gold-500/[0.04] p-4">
      <h3 className="mb-2 text-sm font-semibold text-gold-200">قواعد ORACLE الثلاثة</h3>
      <ul className="space-y-1 text-xs leading-relaxed text-white/70">
        {ORACLE_RULES_AR.map((r, i) => (
          <li key={r} className="flex gap-2">
            <span className="text-gold-300" aria-hidden="true">
              {i + 1}.
            </span>
            <span>{r}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3.5">
      <div className="text-[11px] text-white/45">{label}</div>
      <div className="mt-1 font-display text-lg font-black tabular-nums text-gold-200" dir="ltr">
        {value}
      </div>
      {hint && <div className="mt-0.5 text-[10px] text-white/35">{hint}</div>}
    </div>
  );
}

export function FactList({ facts }: { facts: OracleFact[] }) {
  if (facts.length === 0) return <p className="muted text-xs">مفيش أرقام متاحة دلوقتي.</p>;
  return (
    <ul className="space-y-1.5 text-xs">
      {facts.map((f) => (
        <li key={f.label} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/5 pb-1.5">
          <span className="text-white/70">{f.label}</span>
          <span className="font-semibold text-gold-200" dir="ltr">
            {f.value}
          </span>
          <span className="w-full text-[10px] text-white/30">المصدر: {f.source}</span>
        </li>
      ))}
    </ul>
  );
}

export function Notice({ tone = 'muted', children }: { tone?: 'muted' | 'warn' | 'ok'; children: ReactNode }) {
  const cls =
    tone === 'warn'
      ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
      : tone === 'ok'
        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
        : 'border-white/10 bg-white/[0.03] text-white/70';
  return <p className={`rounded-xl border p-3 text-xs leading-relaxed ${cls}`}>{children}</p>;
}
