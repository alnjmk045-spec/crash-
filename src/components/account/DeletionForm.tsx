'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { t, type Lang } from '@/lib/account-settings';

type Request = {
  id: string;
  status: 'PENDING' | 'CANCELED' | 'COMPLETED';
  reason: string | null;
  requestedAt: string;
  executeAfter: string;
  canceledAt: string | null;
  completedAt: string | null;
  daysLeft: number;
  canCancel: boolean;
};

function fmtDate(iso: string, lang: Lang, timezone: string) {
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', {
      dateStyle: 'long',
      timeZone: timezone
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

/**
 * Account deletion with a real 14-day cooling-off. The request is stored, the
 * date is fixed by the server, and cancelling sets CANCELED so the sweep can
 * never pick it up afterwards.
 */
export function DeletionForm({ lang, timezone }: { lang: Lang; timezone: string }) {
  const [request, setRequest] = useState<Request | null>(null);
  const [loading, setLoading] = useState(true);
  const [reason, setReason] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  function load() {
    setLoading(true);
    api<{ request: Request | null }>('/api/account/deletion-request')
      .then((r) => setRequest(r.request))
      .catch((e) => setErr(e instanceof ApiClientError ? e.message : t(lang, 'تعذّر التحميل.', 'Could not load.')))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit() {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const r = await api<{ request: Request }>('/api/account/deletion-request', {
        method: 'POST',
        json: { reason: reason.trim() || undefined }
      });
      setRequest(r.request);
      setConfirming(false);
      setMsg(t(lang, 'تم تسجيل الطلب. الحساب مش هيتقفل قبل التاريخ المكتوب.', 'Request recorded. Nothing closes before the date shown.'));
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : t(lang, 'تعذّر تسجيل الطلب.', 'Could not record the request.'));
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const r = await api<{ request: Request }>('/api/account/deletion-request', { method: 'DELETE' });
      setRequest(r.request);
      setMsg(t(lang, 'تم إلغاء الطلب. حسابك باقي زي ما هو.', 'Request cancelled. Your account stays as it is.'));
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : t(lang, 'تعذّر الإلغاء.', 'Could not cancel.'));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="skeleton h-40 w-full" />;

  const pending = request?.status === 'PENDING';

  return (
    <div className="space-y-4">
      {request ? (
        <div className={`panel p-5 ${pending ? 'border-red-500/30' : ''}`}>
          <p className="text-sm font-semibold text-white">
            {request.status === 'PENDING'
              ? t(lang, 'طلب حذف مفتوح', 'Deletion request open')
              : request.status === 'CANCELED'
                ? t(lang, 'طلب ملغي', 'Request cancelled')
                : t(lang, 'الحساب مقفول', 'Account closed')}
          </p>
          <dl className="mt-3 space-y-1 text-xs text-white/60">
            <div className="flex justify-between gap-4">
              <dt>{t(lang, 'اتطلب في', 'Requested')}</dt>
              <dd>{fmtDate(request.requestedAt, lang, timezone)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>{t(lang, 'أقرب موعد للحذف', 'Earliest deletion')}</dt>
              <dd>{fmtDate(request.executeAfter, lang, timezone)}</dd>
            </div>
            {pending ? (
              <div className="flex justify-between gap-4">
                <dt>{t(lang, 'باقي', 'Days left')}</dt>
                <dd>
                  {request.daysLeft} {t(lang, 'يوم', 'days')}
                </dd>
              </div>
            ) : null}
            {request.reason ? (
              <div className="flex justify-between gap-4">
                <dt>{t(lang, 'السبب', 'Reason')}</dt>
                <dd className="text-end">{request.reason}</dd>
              </div>
            ) : null}
          </dl>
          {pending ? (
            <button type="button" className="btn btn-gold mt-4" disabled={busy} onClick={cancel}>
              {t(lang, 'إلغاء طلب الحذف', 'Cancel the deletion request')}
            </button>
          ) : null}
        </div>
      ) : (
        <div className="panel p-5">
          <p className="text-sm text-white/70">
            {t(
              lang,
              'لو طلبت حذف الحساب، بيدخل فترة سماح 14 يوم. خلال الفترة دي تقدر تلغي الطلب في أي وقت، ومش بيتحذف أي حاجة قبل ما تخلص.',
              'If you ask to close your account, there is a 14-day cooling-off. You can cancel at any time during it, and nothing is removed before it ends.'
            )}
          </p>
          <label className="label mt-4" htmlFor="reason">
            {t(lang, 'السبب (اختياري)', 'Reason (optional)')}
          </label>
          <textarea
            id="reason"
            className="input min-h-20"
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t(lang, 'تقدر تقولنا ليه، ده بيساعدنا.', 'You can tell us why — it helps.')}
          />
          <ul className="mt-4 space-y-1 text-[11px] leading-relaxed text-white/40">
            <li>
              • {t(lang, 'الحساب اللي فيه رصيد أو أرباح معلقة بيتوقف للحذف لحد ما فريق الدعم يراجعه.', 'An account holding a balance or pending earnings is held for review instead of being closed automatically.')}
            </li>
            <li>• {t(lang, 'بعد التنفيذ بيتشال اسمك وصورتك وبريدك وبيانات الدخول.', 'After execution your name, photo, email and sign-in details are removed.')}</li>
          </ul>
          <button type="button" className="btn btn-gold mt-4" disabled={busy} onClick={submit}>
            {confirming
              ? t(lang, 'اضغط تاني للتأكيد', 'Tap again to confirm')
              : t(lang, 'اطلب حذف الحساب', 'Request account deletion')}
          </button>
        </div>
      )}
      <div aria-live="polite" className="text-xs">
        {err ? <p className="text-red-300">{err}</p> : msg ? <p className="text-emerald-300">{msg}</p> : null}
      </div>
    </div>
  );
}
