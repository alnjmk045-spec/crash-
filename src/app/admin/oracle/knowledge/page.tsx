'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { Notice } from '@/components/oracle/Panels';
import { EmptyState, ErrorState } from '@/components/oracle/States';
import { EMPTY_STATES, ERROR_STATES, KNOWLEDGE_NO_MATCH } from '@/lib/oracle/states';

type Result = { id: string; title: string; body: string; source: string; score: number; tags: string[] };

export default function OracleKnowledgePage() {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const [titleAr, setTitleAr] = useState('');
  const [bodyAr, setBodyAr] = useState('');
  const [tags, setTags] = useState('');
  const [audiences, setAudiences] = useState<string[]>(['MEMBER', 'STAFF']);
  const [saving, setSaving] = useState(false);

  const search = useCallback((query: string) => {
    setLoading(true);
    api<{ results: Result[] }>(`/api/oracle/knowledge${query ? `?q=${encodeURIComponent(query)}` : ''}`)
      .then((r) => {
        setResults(r.results);
        setError(null);
      })
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل قاعدة المعرفة'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    search('');
  }, [search]);

  async function save() {
    setSaving(true);
    setNote(null);
    try {
      await api('/api/oracle/knowledge', {
        method: 'POST',
        json: {
          titleAr,
          bodyAr,
          tags: tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          audiences
        }
      });
      setNote('اتضاف المدخل ونشره للمساعد.');
      setTitleAr('');
      setBodyAr('');
      setTags('');
      search(q);
    } catch (e) {
      setNote(e instanceof ApiClientError ? e.message : 'فشل الحفظ');
    } finally {
      setSaving(false);
    }
  }

  function toggleAudience(key: string) {
    setAudiences((list) => (list.includes(key) ? list.filter((a) => a !== key) : [...list, key]));
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <section className="panel p-4">
        <h2 className="heading mb-3 text-base">قاعدة معرفة ORACLE</h2>
        <form
          className="mb-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            search(q);
          }}
        >
          <input
            className="input h-10 flex-1 text-sm"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث: VIP، تحويل، تذاكر، شيفت…"
            aria-label="بحث في قاعدة المعرفة"
          />
          <button type="submit" className="btn btn-ghost h-10 px-3 text-xs">
            بحث
          </button>
        </form>

        {error && <ErrorState copy={ERROR_STATES.knowledge} detail={error} onRetry={() => search(q)} compact />}
        {loading ? (
          <div className="space-y-2">
            <div className="skeleton h-12 w-full" />
            <div className="skeleton h-12 w-full" />
          </div>
        ) : results.length === 0 ? (
          <EmptyState
            copy={q.trim() ? KNOWLEDGE_NO_MATCH : EMPTY_STATES.knowledge}
            testId={q.trim() ? 'oracle-knowledge-nomatch' : 'oracle-knowledge-empty'}
          />
        ) : (
          <ul className="space-y-2">
            {results.map((r) => (
              <li key={r.id} className="rounded-xl border border-white/10 bg-white/[0.02]">
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-2 p-3 text-start"
                  onClick={() => setOpenId(openId === r.id ? null : r.id)}
                  aria-expanded={openId === r.id}
                >
                  <span className="text-sm font-semibold text-white/85">{r.title}</span>
                  <span className="shrink-0 text-[10px] text-white/35">
                    {r.source === 'core' ? 'قواعد المنصة' : r.source === 'help' ? 'مركز المساعدة' : 'قاعدة المعرفة'}
                    {r.score > 0 ? ` · ${r.score}` : ''}
                  </span>
                </button>
                {openId === r.id && (
                  <p className="whitespace-pre-wrap border-t border-white/5 p-3 text-xs leading-relaxed text-white/70">{r.body}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <aside className="panel p-4">
        <h3 className="mb-2 text-sm font-semibold text-white/80">مدخل جديد</h3>
        <p className="muted mb-3 text-[11px]">
          المدخلات اللي بتتكتب هنا بتدخل مباشرة في إجابات المساعد. المحتوى اللي جاي من الكود أو من مركز المساعدة بيتعدّل من مصدره.
        </p>
        <div className="space-y-2">
          <input className="input h-10 w-full text-sm" value={titleAr} onChange={(e) => setTitleAr(e.target.value)} placeholder="العنوان" aria-label="عنوان المدخل" />
          <textarea
            className="input min-h-[120px] w-full p-2 text-sm"
            value={bodyAr}
            onChange={(e) => setBodyAr(e.target.value)}
            placeholder="النص الكامل — خطوات واضحة وأرقام حقيقية فقط"
            aria-label="نص المدخل"
          />
          <input className="input h-10 w-full text-sm" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="كلمات مفتاحية مفصولة بفاصلة" aria-label="كلمات مفتاحية" />
          <div className="flex flex-wrap gap-1.5">
            {['MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT'].map((a) => (
              <button
                key={a}
                type="button"
                className={`chip-btn ${audiences.includes(a) ? 'chip-btn-active' : ''}`}
                onClick={() => toggleAudience(a)}
              >
                {a}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn btn-gold h-10 w-full text-sm"
            disabled={saving || titleAr.trim().length < 3 || bodyAr.trim().length < 10 || audiences.length === 0}
            onClick={() => void save()}
          >
            {saving ? 'بيحفظ…' : 'أضف وانشر'}
          </button>
          {note && <Notice tone="ok">{note}</Notice>}
        </div>
      </aside>
    </div>
  );
}
