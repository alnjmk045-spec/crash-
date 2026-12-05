'use client';

import { useEffect, useRef, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import type { OracleAnswer, OracleAudience, OracleSuggestedAction, OracleTurn } from '@/lib/oracle/types';
import { Transcript } from './Transcript';
import { Notice } from './Panels';
import { EmptyState, ErrorState, ModelUnavailableBanner } from './States';
import { EMPTY_STATES, ERROR_STATES, MODEL_UNAVAILABLE, NO_ANSWER } from '@/lib/oracle/states';

type Turn = OracleTurn & {
  citations?: { title: string; source: string }[];
  suggested?: OracleSuggestedAction[];
  latencyMs?: number;
};

type Status = { configured: boolean; label: string; model: string; provider: string };

type AnswerPayload = OracleAnswer & { audience: OracleAudience };

const SUGGESTIONS = [
  'إزاي أكسب نقاط أسرع؟',
  'إيه مستويات VIP ومزاياها؟',
  'الحد الأدنى للتحويل كام؟',
  'إزاي أنشر فيديو؟'
];

/**
 * The assistant surface.
 *
 * Every answer shows whether a live model produced it, which sources it used,
 * and what the assistant did *not* do. The two action buttons (handoff and
 * proposal) are the only things here that touch the platform, and both are
 * explicit clicks that a human makes.
 */
export function ChatPanel({ audience }: { audience: OracleAudience }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [lastQuestion, setLastQuestion] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [rated, setRated] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    api<{ status: Status }>('/api/oracle/chat')
      .then((r) => setStatus(r.status))
      .catch(() => setStatus(null));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [turns.length, busy]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    setBusy(true);
    setError(null);
    setNote(null);
    setLastQuestion(question);
    setTurns((t) => [...t, { role: 'USER', content: question }]);
    setInput('');

    try {
      const res = await api<AnswerPayload>('/api/oracle/chat', {
        method: 'POST',
        json: { message: question, conversationId, audience }
      });
      setConversationId(res.conversationId);
      setTurns((t) => [
        ...t,
        {
          role: 'ASSISTANT',
          content: res.answer,
          model: res.model || null,
          fallback: res.fallback,
          citations: res.citations?.map((c) => ({ title: c.title, source: c.source })),
          suggested: res.suggestedActions,
          latencyMs: res.latencyMs
        }
      ]);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'تعذّر الوصول للمساعد');
    } finally {
      setBusy(false);
    }
  }

  async function handoff() {
    if (!conversationId) {
      setNote('ابعت سؤال الأول، وبعدها التحويل بيفتح تذكرة فيها المحادثة.');
      return;
    }
    try {
      const r = await api<{ ticketId: string; message: string }>(`/api/oracle/conversations/${conversationId}/handoff`, {
        method: 'POST',
        json: {}
      });
      setNote(`${r.message} رقم التذكرة: ${r.ticketId}`);
    } catch (e) {
      setNote(e instanceof ApiClientError ? e.message : 'فشل التحويل');
    }
  }

  async function propose() {
    const lastUser = [...turns].reverse().find((t) => t.role === 'USER');
    if (!lastUser) {
      setNote('مفيش طلب مسجّل بعد.');
      return;
    }
    try {
      await api('/api/oracle/proposals', {
        method: 'POST',
        json: {
          kind: 'account_action',
          title: lastUser.content.slice(0, 120),
          summary: `طلب المستخدم: ${lastUser.content.slice(0, 1200)}\n\nORACLE لم ينفّذ أي إجراء. الاقتراح ده محتاج قرار بشري.`,
          payload: { conversationId }
        }
      });
      setNote('اتسجل اقتراح بانتظار موافقة الإدارة العليا. مفيش أي تغيير اتنفّذ على المنصة.');
    } catch (e) {
      setNote(e instanceof ApiClientError ? e.message : 'فشل تسجيل الاقتراح');
    }
  }

  async function rate(value: number) {
    if (!conversationId || rated) return;
    try {
      await api(`/api/oracle/conversations/${conversationId}/feedback`, { method: 'POST', json: { rating: value } });
      setRated(true);
      setNote('شكرًا — التقييم اتحفظ في لوحة متابعة المساعد.');
    } catch {
      setNote('مقدرناش نحفظ التقييم.');
    }
  }

  const last = turns[turns.length - 1];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] ring-1 ring-inset ${
            status?.configured
              ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30'
              : 'bg-amber-500/15 text-amber-300 ring-amber-500/30'
          }`}
        >
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
          {status?.configured ? `نموذج مباشر: ${status.label} · ${status.model}` : 'بدون مزوّد — إجابات من قاعدة المعرفة'}
        </span>
        <span className="chip">الجمهور: {audience}</span>
        {last?.latencyMs !== undefined && <span className="chip" dir="ltr">{last.latencyMs} ms</span>}
      </div>

      {status && !status.configured && <ModelUnavailableBanner copy={MODEL_UNAVAILABLE} />}

      <div className="panel max-h-[52vh] min-h-[240px] space-y-3 overflow-y-auto p-4">
        <Transcript turns={turns} empty={<EmptyState copy={EMPTY_STATES.chat} testId="oracle-chat-empty" />} />
        {busy && <p className="muted animate-pulse text-xs">ORACLE بيكتب…</p>}
        <div ref={endRef} />
      </div>

      {last?.citations && last.citations.length > 0 && (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
          <div className="mb-1 text-[11px] text-white/45">مصادر آخر إجابة</div>
          <ul className="space-y-1 text-[11px] text-white/65">
            {last.citations.map((c) => (
              <li key={c.title}>• {c.title} <span className="text-white/30">({c.source})</span></li>
            ))}
          </ul>
        </div>
      )}

      {last?.suggested && last.suggested.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {last.suggested.some((s) => s.kind === 'handoff') && (
            <button type="button" className="btn btn-ghost h-9 text-xs" onClick={handoff}>
              حوّل لمختص بشري
            </button>
          )}
          {last.suggested.some((s) => s.kind === 'proposal') && (
            <button type="button" className="btn btn-gold h-9 text-xs" onClick={propose}>
              جهّز طلب موافقة
            </button>
          )}
        </div>
      )}

      {last?.role === 'ASSISTANT' && last.fallback && (!last.citations || last.citations.length === 0) && (
        <EmptyState copy={NO_ANSWER} compact testId="oracle-no-answer" />
      )}

      {note && <Notice tone="ok">{note}</Notice>}
      {error && (
        <ErrorState
          copy={ERROR_STATES.chat}
          detail={error}
          onRetry={lastQuestion ? () => void send(lastQuestion) : undefined}
          compact
        />
      )}

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <input
          className="input h-11 flex-1 text-sm"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="اكتب سؤالك…"
          aria-label="سؤال لـ ORACLE"
          maxLength={2000}
        />
        <button type="submit" className="btn btn-gold h-11 px-4 text-sm" disabled={busy || !input.trim()}>
          اسأل
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button key={s} type="button" className="chip-btn" onClick={() => void send(s)} disabled={busy}>
            {s}
          </button>
        ))}
      </div>

      {conversationId && (
        <div className="flex items-center gap-2 text-[11px] text-white/45">
          <span>قيّم الإجابة:</span>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              className="rounded px-1.5 py-0.5 text-white/60 ring-1 ring-white/10 hover:text-gold-200 disabled:opacity-40"
              onClick={() => void rate(n)}
              disabled={rated}
              aria-label={`تقييم ${n} من 5`}
            >
              {n}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
