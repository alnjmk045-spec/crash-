'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';
import { PageHero } from '@/components/PageHero';

type Group = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  owner: string;
  pricePoints: number;
  members: number;
  memberLimit: number | null;
};

type Mine = { slug: string; name: string; expiresAt: string };

const pts = (n: number) => n.toLocaleString('en-US');

const dateAr = (iso: string) =>
  new Date(iso).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });

export default function ClubsPage() {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [mine, setMine] = useState<Mine[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [err, setErr] = useState('');

  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('500');
  const [limit, setLimit] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  function load() {
    api<{ groups: Group[]; mine: Mine[]; signedIn: boolean }>('/api/clubs')
      .then((r) => {
        setGroups(r.groups);
        setMine(r.mine);
        setSignedIn(r.signedIn);
        setErr('');
      })
      .catch((e) => {
        setGroups([]);
        setErr(e instanceof ApiClientError ? e.message : 'تعذّر تحميل النوادي');
      });
  }

  useEffect(() => {
    load();
  }, []);

  async function create() {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const res = await api<{ group: { slug: string; name: string } }>('/api/clubs', {
        method: 'POST',
        json: {
          name,
          description,
          pricePoints: Number(price) || 0,
          memberLimit: limit ? Number(limit) : undefined
        }
      });
      setMsg(`نادي "${res.group.name}" اتفتح.`);
      setName('');
      setDescription('');
      setOpen(false);
      load();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر فتح النادي');
    } finally {
      setBusy(false);
    }
  }

  const gold = (groups ?? []).find((g) => g.slug === 'fortress-golden-club') ?? null;
  const others = (groups ?? []).filter((g) => g.slug !== 'fortress-golden-club');

  return (
    <div className="fx-page-flat mx-auto max-w-2xl space-y-5 py-6">
      <PageHero
        art="/3d/obj-trophy.webp"
        kicker="نوادي"
        title="نوادي فورتريس"
        sub="نوادي خاصة بأصحابها. الاشتراك بالنقاط، وصاحب النادي بياخد نصيبه من كل اشتراك."
      />

      {err && <div className="panel border-red-500/40 p-3 text-sm text-red-300">{err}</div>}
      {msg && <div className="panel border-emerald-500/40 p-3 text-sm text-emerald-300">{msg}</div>}

      {mine.length > 0 && (
        <section className="panel space-y-2 p-4">
          <p className="eyebrow">اشتراكاتي</p>
          {mine.map((m) => (
            <Link key={m.slug} href={`/clubs/${m.slug}`} className="flex items-center justify-between text-sm">
              <span className="font-bold text-white">{m.name}</span>
              <span className="muted text-[11px]">لحد {dateAr(m.expiresAt)}</span>
            </Link>
          ))}
        </section>
      )}

      {gold && (
        <Link
          href={`/clubs/${gold.slug}`}
          className="group block overflow-hidden rounded-3xl border border-gold-500/25 bg-ink-850/70 transition hover:-translate-y-0.5 hover:border-gold-500/45 hover:shadow-[0_24px_70px_-40px_rgba(232,182,76,0.6)]"
        >
          <div className="relative h-40 overflow-hidden">
            <img
              src="/club-art/golden.webp"
              alt={gold.name}
              width={960}
              height={420}
              loading="eager"
              decoding="async"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
            />
            <span className="absolute start-3 top-3 chip-gold text-[10px]">النادي الرسمي</span>
          </div>
          <div className="space-y-2 p-4">
            <h2 className="font-display text-xl font-black leading-tight text-white">{gold.name}</h2>
            {gold.description && (
              <p className="line-clamp-2 text-xs leading-relaxed text-white/55">{gold.description}</p>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
              <span className="font-bold text-gold-300">{pts(gold.pricePoints)} نقطة/شهر</span>
              <span className="text-white/45">صاحب النادي: {gold.owner}</span>
              <span className="text-white/45">
                {gold.members === 0
                  ? 'كن أول عضو'
                  : `${gold.members}${gold.memberLimit ? ` / ${gold.memberLimit}` : ''} عضو`}
              </span>
            </div>
            <span className="btn-gold mt-1 inline-flex h-10 items-center px-5 text-sm">ادخل النادي</span>
          </div>
        </Link>
      )}

      <section className="panel p-5">
        <h2 className="heading text-lg">إيه اللي جوه النادي؟</h2>
        <ul className="mt-3 space-y-2 text-xs leading-relaxed text-white/70">
          <li className="flex gap-2">
            <span className="text-gold-300">◆</span> مساحة خاصة للأعضاء، مش مفتوحة لأي حد.
          </li>
          <li className="flex gap-2">
            <span className="text-gold-300">◆</span> نقاشات وتحديات أسبوعية بين الأعضاء.
          </li>
          <li className="flex gap-2">
            <span className="text-gold-300">◆</span> ترشيح أفضل محتوى على المنصة من داخل النادي.
          </li>
          <li className="flex gap-2">
            <span className="text-gold-300">◆</span> الاشتراك بالنقاط بس — من غير كارت ولا دفع من برّه المنصة.
          </li>
        </ul>
      </section>

      <section className="panel space-y-3 p-5">
        <div>
          <h2 className="heading text-lg">افتح ناديك</h2>
          <p className="muted mt-1 text-xs leading-relaxed">
            أي عضو يقدر يفتح نادي، يحدد اشتراكه الشهري بالنقاط، وياخد 80% من كل اشتراك. المنصة بتاخد 20%.
          </p>
        </div>
        {signedIn ? (
          <button className="btn btn-luxe h-10 w-full text-sm" onClick={() => setOpen((v) => !v)}>
            {open ? 'إلغاء' : 'افتح نادي'}
          </button>
        ) : (
          <Link href="/login" className="btn btn-luxe h-10 w-full text-sm">
            سجّل الدخول عشان تفتح نادي
          </Link>
        )}

        {open && signedIn && (
          <div className="space-y-3 pt-1">
            <div>
              <label className="muted text-[11px]">اسم النادي</label>
              <input className="input mt-1 w-full" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
            </div>
            <div>
              <label className="muted text-[11px]">وصف قصير</label>
              <textarea
                className="input mt-1 w-full"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={400}
              />
            </div>
            <div className="flex gap-3">
              <div className="flex-1">
                <label className="muted text-[11px]">الاشتراك الشهري (نقطة)</label>
                <input
                  className="input mt-1 w-full"
                  inputMode="numeric"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </div>
              <div className="flex-1">
                <label className="muted text-[11px]">حد الأعضاء (اختياري)</label>
                <input
                  className="input mt-1 w-full"
                  inputMode="numeric"
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                />
              </div>
            </div>
            <p className="muted text-[11px]">
              من {pts(100)} لـ {pts(100_000)} نقطة في الشهر. المنصة بتاخد 20% من كل اشتراك، والباقي ليك.
            </p>
            <button className="btn btn-luxe w-full" disabled={busy || name.trim().length < 3} onClick={create}>
              {busy ? 'بيتفتح…' : 'افتح النادي'}
            </button>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="heading text-lg">كل النوادي</h2>
          <span className="muted text-xs">{groups ? `${groups.length} نادي` : 'بيتحمّل…'}</span>
        </div>

        {groups === null && <div className="panel p-6 text-center text-sm muted">بيتحمّل…</div>}

        {groups !== null && others.length === 0 && (
          <div className="panel space-y-2 p-6 text-center">
            <p className="text-sm font-bold text-white">لسه مفيش نادي من الأعضاء</p>
            <p className="muted text-xs">
              النادي الرسمي فوق هو الوحيد المتاح دلوقتي. أول نادي يفتحه عضو هيظهر هنا.
            </p>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {others.map((g) => (
            <Link key={g.id} href={`/clubs/${g.slug}`} className="panel space-y-2 p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-black text-white">{g.name}</p>
                <span className="badge shrink-0 text-[10px]">{pts(g.pricePoints)} نقطة/شهر</span>
              </div>
              {g.description && <p className="muted line-clamp-2 text-xs">{g.description}</p>}
              <div className="flex items-center justify-between text-[11px]">
                <span className="muted">صاحب النادي: {g.owner}</span>
                <span className="text-gold-300">
                  {g.members === 0 ? 'كن أول عضو' : `${g.members}${g.memberLimit ? ` / ${g.memberLimit}` : ''} عضو`}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
