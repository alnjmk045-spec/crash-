'use client';

import { useState } from 'react';
import { ConfirmButton } from '@/components/ConfirmButton';
import { Ratio } from '@/components/Ratio';
import { AdminHeading, Panel, State, Badge, Th, Td, useAdminData } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';

type Rule = {
  id: string;
  name: string;
  kind: 'VIDEO' | 'OFFER' | 'TIP' | 'MILESTONE' | 'ANNOUNCE';
  status: 'ACTIVE' | 'PAUSED';
  minFollowers: number;
  includeAdmins: boolean;
  activeWithinDays: number;
  toChannel: boolean;
  toInApp: boolean;
  toPush: boolean;
  toTelegramDm: boolean;
  everyHours: number;
  maxPerDay: number;
  quietStart: number;
  quietEnd: number;
  tone: string;
  headline: string | null;
  message: string | null;
  ctaText: string;
  ctaLink: string;
  lastRunAt: string | null;
  nextRunAt: string | null;
  sentToday: number;
  reach: number;
  triggerEvent: string | null;
  triggerThreshold: number;
  triggerWindowHours: number;
  triggerOnce: boolean;
  triggerFiredAt: string | null;
  triggerLastCount: number | null;
  trigger: {
    label: string;
    count: number;
    threshold: number;
    windowHours: number;
    eligible: boolean;
    alreadyFired: boolean;
  } | null;
};

type Log = {
  id: string;
  kind: string;
  title: string;
  body: string;
  link: string | null;
  audience: number;
  inAppSent: number;
  pushSent: number;
  dmSent: number;
  channelSent: boolean;
  trigger: string;
  createdAt: string;
};

type Data = { rules: Rule[]; logs: Log[]; channelId: string | null };

const KIND_LABEL: Record<Rule['kind'], string> = {
  VIDEO: 'فيديوهات جديدة',
  OFFER: 'عروض',
  TIP: 'نصائح',
  MILESTONE: 'إنجازات',
  ANNOUNCE: 'إعلان مكتوب'
};

const EVENT_LABEL: Record<string, string> = {
  USER_SIGNUP: 'عضو جديد يسجّل',
  VIDEO_PUBLISHED: 'فيديو يُنشر',
  PAYOUT_REQUESTED: 'طلب سحب أرباح',
  TICKET_OPENED: 'تذكرة دعم تُفتح',
  REPORT_FILED: 'بلاغ جديد',
  EARNINGS_APPROVED: 'اعتماد أرباح'
};

type Draft = {
  id: string;
  caption: string;
  status: string;
  mediaUrl: string | null;
  error: string | null;
  createdAt: string;
};

function fmt(dt: string | null) {
  if (!dt) return '—';
  return new Date(dt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' });
}

export default function AutoPilotPage() {
  const { data, loading, error, reload } = useAdminData<Data>('/api/admin/autopilot');
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // create form
  const [name, setName] = useState('بث الفيديوهات التلقائي');
  const [kind, setKind] = useState<Rule['kind']>('VIDEO');
  const [minFollowers, setMinFollowers] = useState(1000);
  const [includeAdmins, setIncludeAdmins] = useState(true);
  const [everyHours, setEveryHours] = useState(6);
  const [maxPerDay, setMaxPerDay] = useState(6);
  const [toChannel, setToChannel] = useState(true);
  const [toInApp, setToInApp] = useState(true);
  const [toPush, setToPush] = useState(false);
  const [toTelegramDm, setToTelegramDm] = useState(false);
  const [triggerEvent, setTriggerEvent] = useState('');
  const [triggerThreshold, setTriggerThreshold] = useState(1);
  const [triggerWindowHours, setTriggerWindowHours] = useState(24);
  const [triggerOnce, setTriggerOnce] = useState(true);
  const [headline, setHeadline] = useState('');
  const [message, setMessage] = useState('');

  // publish an image post to the feed
  const drafts = useAdminData<{ drafts: Draft[] }>('/api/admin/autopilot/content');
  const [postCaption, setPostCaption] = useState('');
  const [postMedia, setPostMedia] = useState('');
  const [postDraft, setPostDraft] = useState('');
  const [postCtaLabel, setPostCtaLabel] = useState('');
  const [postCtaHref, setPostCtaHref] = useState('');

  const [channelId, setChannelId] = useState('');
  const [channelBusy, setChannelBusy] = useState(false);

  async function act(key: string, fn: () => Promise<unknown>, msg: string) {
    setBusy(key);
    setNotice(null);
    try {
      await fn();
      setNotice(msg);
      reload();
    } catch (e) {
      setNotice(e instanceof ApiClientError ? e.message : 'تعذّر تنفيذ العملية');
    } finally {
      setBusy(null);
    }
  }

  async function create() {
    await act(
      'create',
      () =>
        api('/api/admin/autopilot', {
          method: 'POST',
          json: {
            name,
            kind,
            minFollowers,
            includeAdmins,
            everyHours,
            maxPerDay,
            toChannel,
            toInApp,
            toPush,
            toTelegramDm,
            triggerEvent: triggerEvent || null,
            triggerThreshold,
            triggerWindowHours,
            triggerOnce,
            headline: kind === 'ANNOUNCE' ? headline.trim() : undefined,
            message: kind === 'ANNOUNCE' ? message.trim() : undefined
          }
        }),
      'تم إنشاء القاعدة وتفعيلها ✅'
    );
  }

  async function publishImage() {
    await act(
      'publish',
      () =>
        api('/api/admin/autopilot/publish', {
          method: 'POST',
          json: {
            draftId: postDraft || undefined,
            mediaUrl: postDraft ? undefined : postMedia.trim(),
            caption: postCaption.trim() || undefined,
            ctaLabel: postCtaLabel.trim() || undefined,
            ctaHref: postCtaHref.trim() || undefined
          }
        }),
      'تم نشر الصورة في الفيد ✅'
    );
    setPostCaption('');
    setPostMedia('');
    setPostDraft('');
    setPostCtaLabel('');
    setPostCtaHref('');
  }

  async function toggle(rule: Rule) {
    await act(
      rule.id,
      () =>
        api('/api/admin/autopilot', {
          method: 'PATCH',
          json: { id: rule.id, status: rule.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE' }
        }),
      rule.status === 'ACTIVE' ? 'تم إيقاف القاعدة مؤقتًا' : 'تم تفعيل القاعدة'
    );
  }

  async function runNow(rule: Rule) {
    await act(
      rule.id,
      () => api('/api/admin/autopilot/run', { method: 'POST', json: { id: rule.id } }),
      'تم الإرسال الآن 🚀'
    );
  }

  async function remove(rule: Rule) {
    await act(rule.id, () => api(`/api/admin/autopilot?id=${rule.id}`, { method: 'DELETE' }), 'تم الحذف');
  }

  async function saveChannel() {
    setChannelBusy(true);
    setNotice(null);
    try {
      await api('/api/admin/autopilot/channel', { method: 'POST', json: { channelId } });
      setNotice('تم حفظ قناة التليجرام ✅');
      reload();
    } catch (e) {
      setNotice(e instanceof ApiClientError ? e.message : 'تعذّر حفظ القناة');
    } finally {
      setChannelBusy(false);
    }
  }

  const active = data?.rules.filter((r) => r.status === 'ACTIVE').length ?? 0;
  const totalReach = data?.rules.reduce((s, r) => Math.max(s, r.reach), 0) ?? 0;

  return (
    <div className="space-y-5">
      <AdminHeading
        title="الطيار الآلي — AutoPilot"
        subtitle="إرسال تلقائي للعروض والفيديوهات الجديدة للمسؤولين + الحسابات التي تتابعها أكثر من 1000 متابع، مباشرة إلى القناة."
      />

      {notice && (
        <p className="rounded-lg bg-gold-500/10 p-3 text-sm text-gold-200">{notice}</p>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'القواعد', value: data?.rules.length ?? 0 },
          { label: 'نشطة', value: active },
          { label: 'أقصى وصول', value: totalReach },
          { label: 'القناة', value: data?.channelId ? 'مضبوطة' : 'غير مضبوطة' }
        ].map((k) => (
          <div key={k.label} className="panel p-4">
            <p className="muted text-xs">{k.label}</p>
            <p className="heading mt-1 text-xl">{k.value}</p>
          </div>
        ))}
      </div>

      {/* Channel config */}
      <Panel>
        <h3 className="heading mb-2 text-sm">قناة التليجرام</h3>
        <p className="muted mb-3 text-xs">
          معرّف القناة (مثال: <code>@fortress_channel</code> أو <code>-1001234567890</code>). لازم البوت يكون أدمن في القناة.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            className="input max-w-xs"
            placeholder={data?.channelId || '@your_channel'}
            value={channelId}
            onChange={(e) => setChannelId(e.target.value)}
          />
          <button className="btn btn-gold" disabled={channelBusy || !channelId.trim()} onClick={saveChannel}>
            {channelBusy ? 'جارٍ الحفظ…' : 'حفظ القناة'}
          </button>
        </div>
        {data?.channelId && <p className="muted mt-2 text-xs">الحالية: {data.channelId}</p>}
      </Panel>

      {/* Create rule */}
      <Panel>
        <h3 className="heading mb-3 text-sm">إنشاء قاعدة جديدة</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="label">اسم القاعدة</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block">
            <span className="label">النوع</span>
            <select className="input" value={kind} onChange={(e) => setKind(e.target.value as Rule['kind'])}>
              {Object.entries(KIND_LABEL).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">الحد الأدنى للمتابعين</span>
            <input
              className="input"
              type="number"
              min={0}
              value={minFollowers}
              onChange={(e) => setMinFollowers(Number(e.target.value))}
            />
          </label>
          <label className="block">
            <span className="label">كل كم ساعة</span>
            <input className="input" type="number" min={1} value={everyHours} onChange={(e) => setEveryHours(Number(e.target.value))} />
          </label>
          <label className="block">
            <span className="label">أقصى عدد يوميًا</span>
            <input className="input" type="number" min={1} value={maxPerDay} onChange={(e) => setMaxPerDay(Number(e.target.value))} />
          </label>
          <div className="flex flex-col justify-end gap-2 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={includeAdmins} onChange={(e) => setIncludeAdmins(e.target.checked)} />
              إشراك المسؤولين دائمًا
            </label>
          </div>

          <p className="muted text-xs sm:col-span-2 lg:col-span-3">
            مُشغّل الحدث يعني «هل حدث هذا خلال آخر ن ساعة، وقت التشغيل اليومي». التشغيل مرة واحدة يوميًا
            عند 09:00 UTC وقد يتأخر داخل تلك الساعة، فلا تبنِ عليه شيئًا يحتاج دقة الدقيقة. النافذة الافتراضية
            24 ساعة حتى لا يضيع حدث وقع بعد التشغيل السابق مباشرة. للتقييم الفوري استخدم «تشغيل».
          </p>
          <label className="block">
            <span className="label">مُشغّل الحدث</span>
            <select className="input" value={triggerEvent} onChange={(e) => setTriggerEvent(e.target.value)}>
              <option value="">بدون — حسب الجدول فقط</option>
              {Object.entries(EVENT_LABEL).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">الحد الأدنى للأحداث</span>
            <input
              className="input"
              type="number"
              min={1}
              value={triggerThreshold}
              onChange={(e) => setTriggerThreshold(Number(e.target.value))}
            />
          </label>
          <label className="block">
            <span className="label">خلال كم ساعة</span>
            <input
              className="input"
              type="number"
              min={1}
              value={triggerWindowHours}
              onChange={(e) => setTriggerWindowHours(Number(e.target.value))}
            />
          </label>
          <div className="flex flex-col justify-end gap-2 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={triggerOnce} onChange={(e) => setTriggerOnce(e.target.checked)} />
              مرة واحدة ثم تتوقف
            </label>
          </div>
        </div>

        {kind === 'ANNOUNCE' && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="label">العنوان</span>
              <input
                className="input"
                maxLength={120}
                placeholder="🎁 مكافأتك اليومية مستنياك"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="label">النص (نسخة لكل إرسال مفصولة بسطر فيه ---)</span>
              <textarea
                className="input min-h-[96px]"
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </label>
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={toChannel} onChange={(e) => setToChannel(e.target.checked)} />
            القناة
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={toInApp} onChange={(e) => setToInApp(e.target.checked)} />
            إشعار داخلي
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={toPush} onChange={(e) => setToPush(e.target.checked)} />
            دفع للمتصفح
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={toTelegramDm} onChange={(e) => setToTelegramDm(e.target.checked)} />
            رسائل تليجرام خاصة
          </label>
        </div>

        <button className="btn btn-gold mt-4" disabled={busy === 'create' || name.trim().length < 2} onClick={create}>
          {busy === 'create' ? 'جارٍ الإنشاء…' : 'إنشاء وتفعيل'}
        </button>
      </Panel>

      {/* Publish an image post */}
      <Panel>
        <h3 className="heading mb-2 text-sm">نشر صورة في الفيد</h3>
        <p className="muted mb-3 text-xs">
          الصورة بتظهر لكل أعضاء المنصة في صفحة الفيد. النشر يدوي دايمًا: الطيار الآلي بيكتب، وإنت اللي بتنشر.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="label">الكابشن</span>
            <textarea
              className="input min-h-[72px]"
              maxLength={600}
              value={postCaption}
              onChange={(e) => setPostCaption(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="label">رابط الصورة</span>
            <input
              className="input"
              dir="ltr"
              placeholder="https://res.cloudinary.com/..."
              value={postMedia}
              onChange={(e) => setPostMedia(e.target.value)}
              disabled={!!postDraft}
            />
          </label>
          <label className="block">
            <span className="label">أو مسودة جاهزة</span>
            <select className="input" value={postDraft} onChange={(e) => setPostDraft(e.target.value)}>
              <option value="">— بدون —</option>
              {(drafts.data?.drafts ?? [])
                .filter((d) => d.status !== 'PUBLISHED' && d.mediaUrl)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.caption.slice(0, 48)}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">زر — النص (اختياري)</span>
            <input
              className="input"
              maxLength={30}
              placeholder="حمّل التطبيق"
              value={postCtaLabel}
              onChange={(e) => setPostCtaLabel(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="label">زر — المسار الداخلي</span>
            <input
              className="input"
              dir="ltr"
              placeholder="/download"
              value={postCtaHref}
              onChange={(e) => setPostCtaHref(e.target.value)}
            />
          </label>
        </div>
        <p className="muted mt-1 text-xs">
          المسار لازم يبدأ بـ / ويكون جوه المنصة (مثال: /earn، /games، /download). مفيش لينكات خارجية.
        </p>
        {(postMedia || postDraft) && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={postDraft ? (drafts.data?.drafts.find((d) => d.id === postDraft)?.mediaUrl ?? '') : postMedia}
            alt="معاينة الصورة"
            className="mt-3 max-h-56 rounded-lg border border-white/10 object-contain"
          />
        )}
        <button
          className="btn btn-gold mt-4"
          disabled={busy === 'publish' || (!postDraft && (!postMedia.trim() || !postCaption.trim()))}
          onClick={publishImage}
        >
          {busy === 'publish' ? 'جارٍ النشر…' : 'انشر في الفيد'}
        </button>
        {(drafts.data?.drafts.length ?? 0) > 0 && (
          <p className="muted mt-2 text-xs">
            مسودات الطيار الآلي: {drafts.data?.drafts.length} — آخر حالة: {drafts.data?.drafts[0]?.status}
          </p>
        )}
      </Panel>

      {/* Rules */}
      <Panel>
        <h3 className="heading mb-3 text-sm">القواعد الحالية</h3>
        <State loading={loading} error={error} empty={!loading && !error && (data?.rules.length ?? 0) === 0} />
        {data && data.rules.length > 0 && (
          <table className="w-full">
            <thead>
              <tr className="border-b border-ink-700">
                <Th>الاسم</Th>
                <Th>النوع</Th>
                <Th>الحالة</Th>
                <Th>الوصول</Th>
                <Th>المُشغّل</Th>
                <Th>كل</Th>
                <Th>آخر إرسال</Th>
                <Th>التالي</Th>
                <Th>إجراءات</Th>
              </tr>
            </thead>
            <tbody>
              {data.rules.map((r) => (
                <tr key={r.id} className="border-b border-ink-800/60">
                  <Td>{r.name}</Td>
                  <Td>{KIND_LABEL[r.kind]}</Td>
                  <Td>
                    <Badge tone={r.status === 'ACTIVE' ? 'green' : 'muted'}>
                      {r.status === 'ACTIVE' ? 'نشطة' : 'موقوفة'}
                    </Badge>
                  </Td>
                  <Td>
                    {r.reach}
                    {r.includeAdmins && <span className="muted"> +مسؤولين</span>}
                  </Td>
                  <Td className="text-xs">
                    {r.trigger ? (
                      <span>
                        {r.trigger.label}
                        <span className="muted">
                          {' '}
                          (<Ratio a={r.trigger.count} b={r.trigger.threshold} /> خلال {r.trigger.windowHours}س)
                        </span>
                        {r.trigger.alreadyFired && <Badge tone="muted">أُطلقت</Badge>}
                      </span>
                    ) : (
                      <span className="muted">الجدول</span>
                    )}
                  </Td>
                  <Td>{r.everyHours}س</Td>
                  <Td className="text-xs">{fmt(r.lastRunAt)}</Td>
                  <Td className="text-xs">{fmt(r.nextRunAt)}</Td>
                  <Td>
                    <div className="flex gap-1">
                      <button className="btn btn-ghost text-xs" disabled={busy === r.id} onClick={() => runNow(r)}>
                        تشغيل
                      </button>
                      <button className="btn btn-ghost text-xs" disabled={busy === r.id} onClick={() => toggle(r)}>
                        {r.status === 'ACTIVE' ? 'إيقاف' : 'تفعيل'}
                      </button>
                      <ConfirmButton
                        className="btn btn-ghost text-xs text-red-300"
                        label="حذف"
                        question={`حذف القاعدة «${r.name}»؟`}
                        onConfirm={() => remove(r)}
                        disabled={busy === r.id}
                      />
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      {/* Logs */}
      <Panel>
        <h3 className="heading mb-3 text-sm">آخر الرسائل المُرسلة</h3>
        <State loading={loading} error={error} empty={!loading && !error && (data?.logs.length ?? 0) === 0} />
        {data && data.logs.length > 0 && (
          <table className="w-full">
            <thead>
              <tr className="border-b border-ink-700">
                <Th>العنوان</Th>
                <Th>النوع</Th>
                <Th>الوصول</Th>
                <Th>داخلي</Th>
                <Th>دفع</Th>
                <Th>قناة</Th>
                <Th>المصدر</Th>
                <Th>الوقت</Th>
              </tr>
            </thead>
            <tbody>
              {data.logs.map((l) => (
                <tr key={l.id} className="border-b border-ink-800/60">
                  <Td className="max-w-[240px] truncate">{l.title}</Td>
                  <Td>{KIND_LABEL[l.kind as Rule['kind']] ?? l.kind}</Td>
                  <Td>{l.audience}</Td>
                  <Td>{l.inAppSent}</Td>
                  <Td>{l.pushSent}</Td>
                  <Td>{l.channelSent ? '✅' : '—'}</Td>
                  <Td className="text-xs">{l.trigger}</Td>
                  <Td className="text-xs">{fmt(l.createdAt)}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  );
}
