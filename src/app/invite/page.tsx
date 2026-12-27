'use client';

import { POINTS_VALUE_AR } from '@/lib/copy/points-value';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';

type Recent = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  country: string | null;
  joinedAt: string;
  isActive: boolean;
};

type Payload = {
  code: string;
  link: string;
  total: number;
  active: number;
  pendingActive: number;
  pointsEarned: number;
  rewards: { signup: number; verified: number; active: number; joinBonus: number; monthlyCap: number };
  verificationAvailable: boolean;
  recent: Recent[];
};

export default function InvitePage() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api<Payload>('/api/referral')
      .then(setData)
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل بيانات الدعوات'));
  }, []);

  async function copy() {
    if (!data) return;
    try {
      await navigator.clipboard?.writeText(data.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('انسخ الرابط يدويًا من الأسفل');
    }
  }

  // The gift lands on email verification, so the share text only names an
  // amount when this deployment can actually pay it.
  const shareText = data
    ? encodeURIComponent(
        data.verificationAvailable
          ? `انضم إليّ على FORTRESS واحصل على ${data.rewards.joinBonus} نقطة هدية 🎁`
          : 'انضم إليّ على FORTRESS 🎁'
      )
    : '';
  const shareUrl = data ? encodeURIComponent(data.link) : '';

  return (
    <div className="mx-auto max-w-3xl py-6">
      <h1 className="heading">ادعُ أصدقاءك واكسب نقاطًا</h1>
      <p className="muted mt-1 text-sm">
        كل شخص يسجّل من رابطك = نقاط لك وله. والنقاط بتزيد أكتر لما العضو الجديد يبدأ يتفرّج أو يلعب فعلاً.
      </p>

      {error && <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}

      {!data ? (
        <div className="panel mt-6 h-40 animate-pulse" />
      ) : (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <Stat label="دعوات مسجّلة" value={data.total} />
            <Stat label="أعضاء نشطون" value={data.active} />
            <Stat label="نقاط مكتسبة" value={data.pointsEarned} accent />
          </div>

          <div className="panel mt-4 p-5">
            <label className="label">رابط الدعوة الخاص بك</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input readOnly value={data.link} className="input flex-1 font-mono text-xs" dir="ltr" onFocus={(e) => e.currentTarget.select()} />
              <button onClick={copy} className="btn-primary shrink-0 px-5">
                {copied ? '✓ تم النسخ' : 'نسخ الرابط'}
              </button>
            </div>
            <p className="mt-2 text-[11px] text-white/35">
              كودك: <span className="font-mono text-gold-300" dir="ltr">{data.code}</span>
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <a
                className="rounded-xl bg-[#25D366]/15 px-4 py-2 text-xs font-semibold text-[#25D366] hover:bg-[#25D366]/25"
                href={`https://wa.me/?text=${shareText}%20${shareUrl}`}
                target="_blank"
                rel="noreferrer"
              >
                واتساب
              </a>
              <a
                className="rounded-xl bg-[#229ED9]/15 px-4 py-2 text-xs font-semibold text-[#229ED9] hover:bg-[#229ED9]/25"
                href={`https://t.me/share/url?url=${shareUrl}&text=${shareText}`}
                target="_blank"
                rel="noreferrer"
              >
                تلجرام
              </a>
              <a
                className="rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
                href={`https://x.com/intent/tweet?text=${shareText}&url=${shareUrl}`}
                target="_blank"
                rel="noreferrer"
              >
                X
              </a>
              <a
                className="rounded-xl bg-[#1877F2]/15 px-4 py-2 text-xs font-semibold text-[#1877F2] hover:bg-[#1877F2]/25"
                href={`https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`}
                target="_blank"
                rel="noreferrer"
              >
                فيسبوك
              </a>
            </div>
          </div>

          <div className="panel mt-4 p-5">
            <h2 className="text-sm font-bold text-white">إزاي بتتحسب النقاط؟</h2>
            <ul className="mt-3 space-y-2 text-xs text-white/60">
              <li className="flex justify-between border-b border-white/5 pb-2">
                <span>لصديقك بعد ما يأكّد بريده</span>
                <span className="font-bold text-gold-300">
                  {data.verificationAvailable ? `+${data.rewards.joinBonus}` : 'بعد تأكيد البريد'}
                </span>
              </li>
              <li className="flex justify-between border-b border-white/5 pb-2">
                <span>لك بعد ما صديقك يأكّد بريده</span>
                <span className="font-bold text-gold-300">
                  {data.verificationAvailable ? `+${data.rewards.verified}` : 'بعد تأكيد البريد'}
                </span>
              </li>
              <li className="flex justify-between">
                <span>ولك تاني لما يبقى نشط (يتفرّج / يلعب / ينشر)</span>
                <span className="font-bold text-gold-300">
                  {data.verificationAvailable ? `+${data.rewards.active}` : 'بعد تأكيد البريد'}
                </span>
              </li>
            </ul>
            {!data.verificationAvailable && (
              <p className="mt-2 text-[11px] text-gold-300/70">
                تأكيد البريد مش متفعّل على النسخة دي، فلحد ما يتفعّل مفيش نقاط دعوات بتتصرف.
              </p>
            )}
            <p className="mt-3 text-[11px] text-white/30">
              النقاط مكافآت داخلية تُستخدم في الألعاب والمكافآت. {POINTS_VALUE_AR} الحد الأقصى من الدعوات {data.rewards.monthlyCap} نقطة في الشهر.
            </p>
          </div>

          <div className="panel mt-4 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">آخر المنضمين</h2>
              {data.pendingActive > 0 && (
                <span className="text-[11px] text-white/40">{data.pendingActive} في انتظار أول نشاط</span>
              )}
            </div>

            {data.recent.length === 0 ? (
              <p className="mt-4 text-xs text-white/40">لسه محدش سجّل من رابطك. ابدأ بمشاركته على واتساب أو تلجرام.</p>
            ) : (
              <ul className="mt-3 divide-y divide-white/5">
                {data.recent.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 py-2.5">
                    {r.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-white/70">
                        {r.displayName.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <Link href={`/u/${r.username}`} className="block truncate text-xs font-semibold text-white hover:text-gold-300">
                        {r.displayName}
                      </Link>
                      <p className="truncate text-[10px] text-white/35" dir="ltr">@{r.username}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        r.isActive ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/10 text-white/40'
                      }`}
                    >
                      {r.isActive ? 'نشط' : 'جديد'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className="panel p-4 text-center">
      <div className={`text-2xl font-extrabold ${accent ? 'text-gold-300' : 'text-white'}`}>
        {value.toLocaleString('en-US')}
      </div>
      <div className="mt-1 text-[11px] text-white/40">{label}</div>
    </div>
  );
}
