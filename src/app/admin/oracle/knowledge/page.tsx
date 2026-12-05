'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { Notice } from '@/components/oracle/Panels';
import { EmptyState, ErrorState } from '@/components/oracle/States';
import { EMPTY_STATES, ERROR_STATES, KNOWLEDGE_NO_MATCH } from '@/lib/oracle/states';

type Result = {
  id: string;
  title: string;
  body: string;
  source: string;
  score: number;
  tags: string[];
  audiences?: string[];
  status?: string;
};

type Draft = { title: string; body: string; tags: string; audiences: string[] };

const AUDIENCES = ['MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT'];
const STATUS_LABEL: Record<string, string> = {
  PUBLISHED: 'منشور',
  DRAFT: 'مسودة',
  ARCHIVED: 'مؤرشف'
};

export default function OracleKnowledgePage() {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const [titleAr, setTitleAr] = useState('');
  const [bodyAr, setBodyAr] = useState('');
  const [tags, setTags] = useState('');
  const [audiences, setAudiences] = useState<string[]>(['MEMBER', 'STAFF']);
  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>({ title: '', body: '', tags: '', audiences: [] });
  const [busyId, setBusyId] = useState<string | null>(null);

  const search = useCallback(
    (query: string, includeArchived = showArchived) => {
      setLoading(true);
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (includeArchived) params.set('includeArchived', '1');
      const qs = params.toString();
      api<{ results: Result[] }>(`/api/oracle/knowledge${qs ? `?${qs}` : ''}`)
        .then((r) => {
          setResults(r.results);
          setError(null);
        })
        .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل قاعدة المعرفة'))
        .finally(() => setLoading(false));
    },
    [showArchived]
  );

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

  function startEdit(r: Result) {
    setEditing(r.id);
    setOpenId(r.id);
    setNote(null);
    setDraft({
      title: r.title,
      body: r.body,
      tags: (r.tags ?? []).join(', '),
      audiences: r.audiences && r.audiences.length > 0 ? [...r.audiences] : [...AUDIENCES]
    });
  }

  async function saveEdit(id: string) {
    setBusyId(id);
    setNote(null);
    try {
      await api(`/api/oracle/knowledge/${id}`, {
        method: 'PATCH',
        json: {
          titleAr: draft.title.trim(),
          bodyAr: draft.body.trim(),
          tags: draft.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          audiences: draft.audiences
        }
      });
      setEditing(null);
      setNote('اتحفظ التعديل. المساعد هيستخدم النص الجديد من السؤال الجاي.');
      search(q);
    } catch (e) {
      setNote(e instanceof ApiClientError ? e.message : 'التعديل فشل');
    } finally {
      setBusyId(null);
    }
  }

  async function setStatus(id: string, status: 'ARCHIVED' | 'PUBLISHED') {
    if (status === 'ARCHIVED' && !window.confirm('أرشفة المدخل؟ هيخرج من إجابات المساعد، ومش بيتمسح.')) return;
    setBusyId(id);
    setNote(null);
    try {
      await api(`/api/oracle/knowledge/${id}`, { method: 'PATCH', json: { status } });
      setNote(status === 'ARCHIVED' ? 'اتأرشف المدخل. مش بيتمسح، وتقدر ترجّعه.' : 'رجع المدخل للنشر.');
      search(q);
    } catch (e) {
      setNote(e instanceof ApiClientError ? e.message : 'العملية فشلت');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <section className="panel p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="heading text-base">قاعدة معرفة ORACLE</h2>
          <label className="flex items-center gap-1.5 text-[11px] text-white/50">
            <input
              type="checkbox"
              className="h-3.5 w-3.5 accent-amber-400"
              checked={showArchived}
              onChange={(e) => {
                setShowArchived(e.target.checked);
                search(q, e.target.checked);
              }}
            />
            اعرض المؤرشف
          </label>
        </div>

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

        {note && <Notice tone="ok">{note}</Notice>}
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
            {results.map((r) => {
              const editable = r.source === 'manual';
              const archived = r.status === 'ARCHIVED';
              return (
                <li
                  key={r.id}
                  className={`rounded-xl border bg-white/[0.02] ${archived ? 'border-white/5 opacity-70' : 'border-white/10'}`}
                >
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
                      {archived ? ' · مؤرشف' : ''}
                    </span>
                  </button>

                  {openId === r.id && editing !== r.id && (
                    <div className="border-t border-white/5">
                      <p className="whitespace-pre-wrap p-3 text-xs leading-relaxed text-white/70">{r.body}</p>
                      {editable ? (
                        <div className="flex flex-wrap items-center gap-1.5 px-3 pb-3">
                          <button
                            type="button"
                            className="btn btn-ghost h-7 px-2 text-[10px]"
                            disabled={busyId === r.id}
                            onClick={() => startEdit(r)}
                          >
                            تعديل
                          </button>
                          {archived ? (
                            <button
                              type="button"
                              className="btn btn-ghost h-7 px-2 text-[10px]"
                              disabled={busyId === r.id}
                              onClick={() => void setStatus(r.id, 'PUBLISHED')}
                            >
                              رجّعه للنشر
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-ghost h-7 px-2 text-[10px] text-amber-200/90"
                              disabled={busyId === r.id}
                              onClick={() => void setStatus(r.id, 'ARCHIVED')}
                            >
                              أرشفة
                            </button>
                          )}
                          <span className="text-[10px] text-white/30">{STATUS_LABEL[r.status ?? 'PUBLISHED'] ?? r.status}</span>
                          <span className="text-[10px] text-white/25">
                            {(r.audiences ?? []).join(' · ') || 'كل الجماهير'}
                          </span>
                        </div>
                      ) : (
                        <p className="px-3 pb-3 text-[10px] text-white/30">
                          المحتوى ده جاي من الكود أو من مركز المساعدة — بيتعدّل من مصدره.
                        </p>
                      )}
                    </div>
                  )}

                  {openId === r.id && editing === r.id && (
                    <div className="space-y-2 border-t border-white/5 p-3">
                      <input
                        className="input h-9 w-full text-sm"
                        value={draft.title}
                        onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                        aria-label="عنوان المدخل"
                      />
                      <textarea
                        className="input min-h-[120px] w-full p-2 text-sm"
                        value={draft.body}
                        onChange={(e) => setDraft((d) => ({ ...d, body: e.target.value }))}
                        aria-label="نص المدخل"
                      />
                      <input
                        className="input h-9 w-full text-sm"
                        value={draft.tags}
                        onChange={(e) => setDraft((d) => ({ ...d, tags: e.target.value }))}
                        placeholder="كلمات مفتاحية مفصولة بفاصلة"
                        aria-label="كلمات مفتاحية"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {AUDIENCES.map((a) => (
                          <button
                            key={a}
                            type="button"
                            className={`chip-btn ${draft.audiences.includes(a) ? 'chip-btn-active' : ''}`}
                            onClick={() =>
                              setDraft((d) => ({
                                ...d,
                                audiences: d.audiences.includes(a) ? d.audiences.filter((x) => x !== a) : [...d.audiences, a]
                              }))
                            }
                          >
                            {a}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="btn btn-gold h-8 px-3 text-[11px]"
                          disabled={
                            busyId === r.id ||
                            draft.title.trim().length < 3 ||
                            draft.body.trim().length < 10 ||
                            draft.audiences.length === 0
                          }
                          onClick={() => void saveEdit(r.id)}
                        >
                          {busyId === r.id ? 'بيحفظ…' : 'حفظ التعديل'}
                        </button>
                        <button type="button" className="btn btn-ghost h-8 px-3 text-[11px]" onClick={() => setEditing(null)}>
                          إلغاء
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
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
            {AUDIENCES.map((a) => (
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
        </div>
      </aside>
    </div>
  );
}
