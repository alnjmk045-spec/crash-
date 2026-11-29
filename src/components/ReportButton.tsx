'use client';

import { useState } from 'react';
import { api } from '@/lib/client';
import { cn } from '@/lib/utils';
import type { Lang } from '@/lib/i18n';

type TargetType = 'VIDEO' | 'COMMENT' | 'USER' | 'CAMPAIGN';

const REASONS: { key: string; ar: string; en: string }[] = [
  { key: 'spam', ar: 'سبام أو إعلانات مزعجة', en: 'Spam or misleading' },
  { key: 'harassment', ar: 'تنمّر أو إساءة', en: 'Harassment or bullying' },
  { key: 'hate', ar: 'خطاب كراهية', en: 'Hate speech' },
  { key: 'violence', ar: 'عنف أو تهديد', en: 'Violence or threats' },
  { key: 'sexual', ar: 'محتوى جنسي', en: 'Sexual content' },
  { key: 'copyright', ar: 'انتهاك حقوق ملكية', en: 'Copyright violation' },
  { key: 'misinformation', ar: 'معلومات مضللة', en: 'Misinformation' },
  { key: 'other', ar: 'سبب آخر', en: 'Something else' }
];

export function ReportButton({
  targetType,
  targetId,
  lang = 'ar',
  variant = 'icon',
  label
}: {
  targetType: TargetType;
  targetId: string;
  lang?: Lang;
  variant?: 'icon' | 'text' | 'small';
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('spam');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const title = lang === 'ar' ? 'الإبلاغ عن المحتوى' : 'Report content';
  const submitLabel = lang === 'ar' ? 'إرسال البلاغ' : 'Submit report';

  async function submit() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await api('/api/reports', {
        method: 'POST',
        json: { targetType, targetId, reason, details: details.trim() || undefined }
      });
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : lang === 'ar' ? 'تعذّر إرسال البلاغ' : 'Could not send report');
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setOpen(false);
    setTimeout(() => {
      setDone(false);
      setError('');
      setDetails('');
      setReason('spam');
    }, 200);
  }

  return (
    <>
      {variant === 'icon' && (
        <button
          onClick={() => setOpen(true)}
          className="flex flex-col items-center gap-1 text-white/85"
          aria-label={title}
        >
          <span className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-ink-950/50 text-ruby-300 backdrop-blur transition hover:border-ruby-500/50 hover:bg-ruby-500/20">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 21V4m0 0h11l-1.5 4L15 12H4" />
            </svg>
          </span>
          <span className="text-[10px]">{label ?? (lang === 'ar' ? 'بلاغ' : 'Report')}</span>
        </button>
      )}

      {variant === 'text' && (
        <button onClick={() => setOpen(true)} className="chip-btn text-ruby-300">
          🚩 {label ?? (lang === 'ar' ? 'بلاغ' : 'Report')}
        </button>
      )}

      {variant === 'small' && (
        <button
          onClick={() => setOpen(true)}
          className="text-[10px] text-white/35 underline-offset-2 transition hover:text-ruby-300 hover:underline"
        >
          {label ?? (lang === 'ar' ? 'بلاغ' : 'Report')}
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={close}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-t-3xl border border-white/10 bg-ink-850 shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
              <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-ruby-500/20 text-ruby-300">🚩</span>
                {title}
              </h3>
              <button onClick={close} className="text-white/50 hover:text-white" aria-label="close">
                ✕
              </button>
            </div>

            {done ? (
              <div className="space-y-4 px-5 py-8 text-center">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-jade-500/15 text-3xl">✅</div>
                <p className="text-sm font-bold text-white">
                  {lang === 'ar' ? 'تم إرسال البلاغ بنجاح' : 'Report submitted'}
                </p>
                <p className="text-xs leading-relaxed text-white/50">
                  {lang === 'ar'
                    ? 'شكرًا لك — فريق المراجعة هيتابع البلاغ في أقرب وقت.'
                    : 'Thanks — our moderation team will review it shortly.'}
                </p>
                <button onClick={close} className="btn-gold w-full">
                  {lang === 'ar' ? 'تمام' : 'Done'}
                </button>
              </div>
            ) : (
              <>
                <div className="max-h-[52vh] space-y-4 overflow-y-auto px-5 py-4">
                  <div>
                    <p className="mb-2 text-xs font-semibold text-white/70">
                      {lang === 'ar' ? 'سبب البلاغ' : 'Reason'}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {REASONS.map((r) => (
                        <button
                          key={r.key}
                          onClick={() => setReason(r.key)}
                          className={cn(
                            'rounded-xl border px-3 py-2 text-start text-xs transition',
                            reason === r.key
                              ? 'border-ruby-500/60 bg-ruby-500/15 text-white'
                              : 'border-white/10 bg-white/[0.02] text-white/60 hover:border-white/25'
                          )}
                        >
                          {lang === 'ar' ? r.ar : r.en}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-semibold text-white/70">
                      {lang === 'ar' ? 'تفاصيل إضافية (اختياري)' : 'Details (optional)'}
                    </p>
                    <textarea
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      maxLength={1000}
                      rows={3}
                      placeholder={lang === 'ar' ? 'اكتب أي تفاصيل تساعدنا في المراجعة…' : 'Anything that helps us review…'}
                      className="input w-full resize-none"
                    />
                  </div>

                  {error && <p className="text-xs text-ruby-300">{error}</p>}
                </div>

                <div className="flex gap-2 border-t border-white/[0.06] px-5 py-4">
                  <button onClick={close} className="btn-ghost flex-1">
                    {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button onClick={submit} disabled={busy} className="btn-gold flex-1">
                    {busy ? (lang === 'ar' ? 'جارٍ الإرسال…' : 'Sending…') : submitLabel}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
