'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';

type Product = {
  id: string;
  slug: string;
  merchant: string;
  titleAr: string;
  descriptionAr: string | null;
  category: string | null;
  rewardPoints: number;
};

type MyLink = {
  code: string;
  productSlug: string;
  titleAr: string;
  merchant: string;
  rewardPoints: number;
  clicks: number;
  confirmedCount: number;
  confirmedPoints: number;
  pendingCount: number;
};

type Payload = {
  products: Product[];
  links: MyLink[];
  confirmedPoints: number;
  clicks: number;
  signedIn: boolean;
};

const pts = (n: number) => n.toLocaleString('en-US');

export default function AffiliatePage() {
  const [data, setData] = useState<Payload | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState<string | null>(null);

  function load() {
    api<Payload>('/api/affiliate')
      .then((r) => {
        setData(r);
        setErr('');
      })
      .catch((e) => setErr(e instanceof ApiClientError ? e.message : 'تعذّر تحميل برنامج الشركاء'));
  }

  useEffect(() => {
    load();
  }, []);

  async function makeLink(p: Product) {
    setBusy(p.slug);
    setErr('');
    setMsg('');
    try {
      const res = await api<{ path: string }>('/api/affiliate/links', { method: 'POST', json: { productSlug: p.slug } });
      setMsg(`لينك ${p.titleAr} جاهز تحت في «لينكاتي».`);
      await navigator.clipboard?.writeText(`${window.location.origin}${res.path}`).catch(() => undefined);
      setCopied(res.path);
      load();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر إنشاء اللينك');
    } finally {
      setBusy(null);
    }
  }

  async function copy(path: string) {
    await navigator.clipboard?.writeText(`${window.location.origin}${path}`).catch(() => undefined);
    setCopied(path);
  }

  const products = data?.products ?? [];
  const links = data?.links ?? [];

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      <header>
        <p className="eyebrow">شركاء</p>
        <h1 className="display-lg mt-2 !text-2xl">لينكات المنتجات</h1>
        <p className="lede mt-2">
          اختار منتج من برامج الشركاء، خد لينك باسمك، وشاركه. كل زيارة بتتحسب، وكل تحويل يأكده الشريك
          بيدخّلك نقاط.
        </p>
      </header>

      {err && <div className="panel border-red-500/40 p-3 text-sm text-red-300">{err}</div>}
      {msg && <div className="panel border-emerald-500/40 p-3 text-sm text-emerald-300">{msg}</div>}

      {data?.signedIn && (
        <div className="panel grid grid-cols-3 gap-2 p-4 text-center">
          <div>
            <p className="muted text-[10px]">زيارات</p>
            <p className="font-black text-white">{pts(data.clicks)}</p>
          </div>
          <div>
            <p className="muted text-[10px]">تحويلات مؤكدة</p>
            <p className="font-black text-white">{pts(links.reduce((s, l) => s + l.confirmedCount, 0))}</p>
          </div>
          <div>
            <p className="muted text-[10px]">نقاط مكتسبة</p>
            <p className="font-black text-gold-300">{pts(data.confirmedPoints)}</p>
          </div>
        </div>
      )}

      {data && !data.signedIn && (
        <div className="panel space-y-3 p-5 text-center">
          <p className="text-sm font-bold text-white">سجّل الدخول عشان تاخد لينك باسمك</p>
          <Link href="/login" className="btn btn-luxe inline-flex h-9 px-4 text-xs">
            تسجيل الدخول
          </Link>
        </div>
      )}

      {links.length > 0 && (
        <section className="panel space-y-2 p-4">
          <p className="eyebrow">لينكاتي</p>
          {links.map((l) => (
            <div
              key={l.code}
              className="flex items-center justify-between gap-2 border-t border-white/5 pt-2 first:border-0 first:pt-0"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">{l.titleAr}</p>
                <p className="muted text-[10px]">
                  {pts(l.clicks)} زيارة · {l.confirmedCount} مؤكد
                  {l.pendingCount ? ` · ${l.pendingCount} قيد التأكيد` : ''} · {pts(l.confirmedPoints)} نقطة
                </p>
              </div>
              <button className="btn btn-ghost h-8 shrink-0 px-2 text-[10px]" onClick={() => copy(`/r/a/${l.code}`)}>
                {copied === `/r/a/${l.code}` ? 'اتنسخ' : 'انسخ'}
              </button>
            </div>
          ))}
        </section>
      )}

      <p className="muted text-[11px]">
        النقاط بتتضاف بعد ما برنامج الشريك يأكد الطلب. الزيارة لوحدها مش بتدفع حاجة.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        {products.map((p) => (
          <div key={p.id} className="panel space-y-2 p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-black text-white">{p.titleAr}</p>
              <span className="badge shrink-0 text-[10px]">{pts(p.rewardPoints)} نقطة</span>
            </div>
            <p className="muted text-[11px]">{p.merchant}</p>
            {p.descriptionAr && <p className="muted line-clamp-2 text-xs">{p.descriptionAr}</p>}
            {data?.signedIn && (
              <button className="btn btn-luxe h-9 w-full text-xs" disabled={busy === p.slug} onClick={() => makeLink(p)}>
                {busy === p.slug ? 'بيتعمل…' : 'خد اللينك'}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
