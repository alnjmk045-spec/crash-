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

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      <PageHero kicker="نوادي" title="نوادي فورتريس" sub="نوادي خاصة بأصحابها. الاشتراك بالنقاط، وصاحب النادي بياخد نصيبه من كل اشتراك." />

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

      {(() => {
        // The house club: pinned above the list so it is never buried.
        const gold = (groups ?? []).find((g) => g.slug === 'fortress-golden-club');
        if (!gold) return null;
        return (
          <Link href="/clubs/fortress-golden-club" className="door">
            <span className="door__tag">النادي الذهبي</span>
            <span className="door__icon">♛</span>
            <span className="door__label">{gold.name}</span>
            <span className="door__note">نادي فورتريس الرسمي - اشترك بالنقاط وادخل معانا.</span>
          </Link>
        );
      })()}

      <div className="flex items-center justify-between">
        <p className="muted text-xs">{groups ? `${groups.length} نادي` : 'بيتحمّل…'}</p>
        {signedIn ? (
          <button className="btn btn-ghost h-9 px-3 text-xs" onClick={() => setOpen((v) => !v)}>
            {open ? 'إلغاء' : 'افتح نادي'}
          </button>
        ) : (
          <Link href="/login" className="btn btn-ghost h-9 px-3 text-xs">
            سجّل الدخول
          </Link>
        )}
      </div>

      {open && signedIn && (
        <section className="panel space-y-3 p-4">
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
        </section>
      )}

      {groups === null && <div className="panel p-6 text-center text-sm muted">بيتحمّل…</div>}

      {groups?.length === 0 && !err && (
        <div className="panel space-y-2 p-6 text-center">
          <p className="text-sm font-bold text-white">مفيش نوادي لسه</p>
          <p className="muted text-xs">كون أول نادي وابدأ تجمع الناس حواليك.</p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {(groups ?? []).map((g) => (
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
    </div>
  );
}
