'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api } from '@/lib/client';
import { CommandContext, type StreamState } from '@/components/admin/command/context';
import { RANGE_OPTIONS, DEFAULT_RANGE, isRangeKey, type RangeKey } from '@/lib/command/range';
import { applyOrder, groupedScreens, screensFor, type CommandScreenKey } from '@/lib/command/screens';

type Me = { user: { id: string; username: string; role: string; isRoot?: boolean; permissions?: string[] } | null };

const STREAM_LABEL: Record<StreamState, { text: string; cls: string }> = {
  connecting: { text: 'بيتصل…', cls: 'bg-amber-400' },
  live: { text: 'مباشر', cls: 'bg-emerald-400 animate-pulse' },
  polling: { text: 'تحديث يدوي', cls: 'bg-white/40' },
  offline: { text: 'غير متصل', cls: 'bg-red-400' }
};

export default function CommandLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [me, setMe] = useState<Me['user']>(null);
  const [ready, setReady] = useState(false);
  const [range, setRangeState] = useState<RangeKey>(DEFAULT_RANGE);
  const [tick, setTick] = useState(0);
  const [live, setLive] = useState(true);
  const [stream, setStream] = useState<StreamState>('connecting');
  const [order, setOrder] = useState<CommandScreenKey[]>([]);
  const [clock, setClock] = useState('');
  const [customising, setCustomising] = useState(false);

  useEffect(() => {
    api<Me>('/api/auth/me')
      .then((r) => setMe(r.user))
      .catch(() => setMe(null))
      .finally(() => setReady(true));
    api<{ order: string[] }>('/api/admin/command/layout')
      .then((r) => setOrder(r.order as CommandScreenKey[]))
      .catch(() => setOrder([]));
  }, []);

  // Range is remembered per browser so a reload keeps the window the owner chose.
  useEffect(() => {
    try {
      const saved = localStorage.getItem('command.range');
      if (isRangeKey(saved)) setRangeState(saved);
      const liveSaved = localStorage.getItem('command.live');
      if (liveSaved === '0') setLive(false);
    } catch {
      /* storage blocked */
    }
  }, []);

  const setRange = useCallback((r: RangeKey) => {
    setRangeState(r);
    try {
      localStorage.setItem('command.range', r);
    } catch {
      /* ignore */
    }
  }, []);

  const setLivePersist = useCallback((v: boolean) => {
    setLive(v);
    try {
      localStorage.setItem('command.live', v ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const paint = () =>
      setClock(
        new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Africa/Cairo',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false
        }).format(new Date())
      );
    paint();
    const timer = setInterval(paint, 1000);
    return () => clearInterval(timer);
  }, []);

  // The stream is closed while the tab is hidden: a background tab must not
  // keep a serverless function alive every 45 seconds for nobody.
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const onVisibility = () => setVisible(document.visibilityState === 'visible');
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Live channel: SSE, with the browser's own reconnect. A closed stream is
  // expected (the function caps at 45s) and EventSource retries on its own.
  useEffect(() => {
    if (!live || !visible) {
      setStream('polling');
      return;
    }
    setStream('connecting');
    const es = new EventSource(`/api/admin/command/stream?range=${range}`);
    es.addEventListener('snapshot', () => {
      setStream('live');
      setTick((t) => t + 1);
    });
    es.addEventListener('error', () => setStream('offline'));
    es.addEventListener('bye', () => setStream('connecting'));
    return () => es.close();
  }, [live, range, visible]);

  const perms = me?.permissions ?? [];
  const isRoot = Boolean(me?.isRoot || me?.role === 'ROOT_ADMIN');
  const allowed = useMemo(() => applyOrder(screensFor(perms, isRoot), order), [perms, isRoot, order]);
  const groups = useMemo(() => groupedScreens(allowed), [allowed]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  function toggleFullscreen() {
    if (typeof document === 'undefined') return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  }

  async function saveOrder(next: CommandScreenKey[]) {
    setOrder(next);
    try {
      await api('/api/admin/command/layout', { method: 'POST', json: { order: next } });
    } catch {
      /* keep the local order even if the save failed */
    }
  }

  function move(key: CommandScreenKey, dir: -1 | 1) {
    const list = [...allowed.map((s) => s.key)];
    const i = list.indexOf(key);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j]!, list[i]!];
    void saveOrder(list);
  }

  if (!ready) return <div className="skeleton h-64 w-full rounded-2xl" />;
  if (!me) {
    return (
      <main className="container-fx py-16 text-center">
        <h1 className="heading text-2xl">مطلوب تسجيل الدخول</h1>
        <Link href="/login" className="btn btn-gold mt-6">تسجيل الدخول</Link>
      </main>
    );
  }
  if (allowed.length === 0) {
    return (
      <main className="container-fx py-16 text-center">
        <h1 className="heading text-2xl">مفيش شاشات متاحة لحسابك</h1>
        <p className="muted mt-2 text-sm">مركز القيادة محتاج صلاحية عرض المستخدمين على الأقل.</p>
      </main>
    );
  }

  const current = allowed.find((s) => pathname === `/admin/command/${s.key}`) ?? allowed.find((s) => s.key === 'overview') ?? allowed[0]!;
  const state = STREAM_LABEL[stream];

  return (
    <CommandContext.Provider value={{ range, setRange, tick, live, setLive: setLivePersist, stream, refresh }}>
      <div className="space-y-3">
        <header className="relative overflow-hidden rounded-2xl border border-gold-500/20 bg-gradient-to-b from-white/[0.06] to-white/[0.01] p-3 shadow-[0_24px_60px_-40px_rgba(230,181,58,0.6)]">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold-300/70 to-transparent" />
          <div className="flex flex-wrap items-center gap-2">
            {/* The title takes the whole line on a phone. Sharing it with the
                clock and four buttons cut it to "...MMAND CENTER". */}
            <div className="min-w-0 flex-1 basis-full sm:basis-0">
              <p className="text-[9px] font-bold uppercase tracking-[0.32em] text-gold-300/70">FORTRESS</p>
              <h1 className="heading truncate text-base sm:text-lg">COMMAND CENTER</h1>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/30 px-2 py-1 text-[10px] text-white/60">
              <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${state.cls}`} />
              {visible ? state.text : 'متوقف (تاب مخفي)'}
            </span>
            <span className="rounded-full border border-white/10 bg-black/30 px-2 py-1 font-mono text-[11px] tabular-nums text-gold-200" dir="ltr">
              {clock} <span className="text-[9px] text-white/35">CAI</span>
            </span>
            <div className="flex items-center gap-1">
              <button type="button" className="btn btn-ghost h-11 px-2.5 text-[11px] sm:h-8 sm:px-2" onClick={refresh} aria-label="تحديث">
                تحديث
              </button>
              <button type="button" className="btn btn-ghost h-11 px-2.5 text-[11px] sm:h-8 sm:px-2" onClick={() => setLivePersist(!live)} aria-pressed={live}>
                {live ? 'إيقاف المباشر' : 'تشغيل المباشر'}
              </button>
              <button type="button" className="btn btn-ghost h-11 px-2.5 text-[11px] sm:h-8 sm:px-2" onClick={toggleFullscreen}>
                ملء الشاشة
              </button>
              <button type="button" className="btn btn-ghost h-11 px-2.5 text-[11px] sm:h-8 sm:px-2" onClick={() => setCustomising(true)}>
                ترتيب الشاشات
              </button>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1">
            {RANGE_OPTIONS.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setRange(r.key)}
                aria-pressed={range === r.key}
                className={`rounded-full border px-2.5 py-1 text-[10px] transition ${
                  range === r.key
                    ? 'border-gold-400/60 bg-gold-500/20 text-gold-200'
                    : 'border-white/10 bg-white/[0.02] text-white/50 hover:border-gold-500/30 hover:text-white/80'
                }`}
              >
                {r.ar}
              </button>
            ))}
            <span className="ms-auto text-[10px] text-white/30">
              {current.ar} · @{me.username}
            </span>
          </div>
        </header>

        <div className="grid gap-3 lg:grid-cols-[218px_minmax(0,1fr)]">
          <nav aria-label="شاشات مركز القيادة" className="hidden lg:block">
            <div className="sticky top-20 max-h-[calc(100vh-6rem)] space-y-3 overflow-y-auto rounded-2xl border border-white/[0.07] bg-white/[0.02] p-2">
              {groups.map((g) => (
                <div key={g.group}>
                  <p className="px-2 pb-1 text-[9px] font-bold uppercase tracking-[0.16em] text-gold-300/45">{g.label}</p>
                  <ul className="space-y-0.5">
                    {g.items.map((s) => {
                      const active = current.key === s.key;
                      return (
                        <li key={s.key}>
                          <Link
                            href={`/admin/command/${s.key}`}
                            aria-current={active ? 'page' : undefined}
                            className={`flex items-center gap-2 rounded-xl px-2 py-1.5 text-[12px] transition ${
                              active ? 'bg-gold-500/15 text-gold-200 ring-1 ring-gold-500/25' : 'text-white/60 hover:bg-white/[0.05] hover:text-white'
                            }`}
                          >
                            <svg viewBox="0 0 24 24" className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-gold-300' : 'text-white/30'}`} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d={s.icon} />
                            </svg>
                            <span className="min-w-0 flex-1 truncate">{s.ar}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
              <div className="border-t border-white/[0.06] pt-2">
                <Link href="/admin/command/consoles" className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-[12px] text-white/55 hover:bg-white/[0.05] hover:text-white">
                  <span aria-hidden="true" className="text-gold-300/70">⚙</span>
                  <span className="truncate">مراكز الإدارة</span>
                </Link>
                <Link href="/admin" className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-[12px] text-white/55 hover:bg-white/[0.05] hover:text-white">
                  <span aria-hidden="true" className="text-gold-300/70">←</span>
                  <span className="truncate">لوحة الإدارة</span>
                </Link>
              </div>
            </div>
          </nav>

          <main className="min-w-0">
            <div className="mb-2 flex gap-1 overflow-x-auto pb-1 lg:hidden" role="tablist" aria-label="شاشات">
              {allowed.map((s) => (
                <Link
                  key={s.key}
                  href={`/admin/command/${s.key}`}
                  role="tab"
                  aria-selected={current.key === s.key}
                  className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] ${
                    current.key === s.key ? 'border-gold-400/60 bg-gold-500/20 text-gold-200' : 'border-white/10 text-white/55'
                  }`}
                >
                  {s.ar}
                </Link>
              ))}
            </div>
            {children}
          </main>
        </div>

        {customising && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3" role="dialog" aria-modal="true" aria-label="ترتيب الشاشات">
            <button type="button" className="absolute inset-0 bg-black/80" aria-label="إغلاق" onClick={() => setCustomising(false)} />
            <div className="panel relative max-h-[80vh] w-full max-w-md overflow-y-auto border-gold-500/25 p-4">
              <h2 className="heading mb-1 text-base">ترتيب الشاشات</h2>
              <p className="muted mb-3 text-[11px]">الترتيب بيتحفظ على حسابك أنت بس.</p>
              <ul className="space-y-1">
                {allowed.map((s, i) => (
                  <li key={s.key} className="flex items-center gap-2 rounded-lg border border-white/[0.06] px-2 py-1.5">
                    <span className="w-5 text-[10px] text-white/30" dir="ltr">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-[12px] text-white/80">{s.ar}</span>
                    <button type="button" className="btn btn-ghost h-7 w-7 !p-0 text-xs" onClick={() => move(s.key, -1)} aria-label={`تحريك ${s.ar} لأعلى`}>↑</button>
                    <button type="button" className="btn btn-ghost h-7 w-7 !p-0 text-xs" onClick={() => move(s.key, 1)} aria-label={`تحريك ${s.ar} لأسفل`}>↓</button>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn btn-gold mt-3 w-full" onClick={() => setCustomising(false)}>تمام</button>
            </div>
          </div>
        )}
      </div>
    </CommandContext.Provider>
  );
}
