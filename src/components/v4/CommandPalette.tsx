'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';

export type PaletteItem = {
  href: string;
  label: string;
  group: string;
  icon: string;
};

/**
 * FORTRESS V4 global search shell.
 *
 * Opens with Ctrl/Cmd+K or from the command bar. It lists only destinations the
 * signed-in person can actually open (the caller filters the list) plus a real
 * full-text search against /search. No fake rows, no demo entries.
 */
export function CommandPalette({
  open,
  onClose,
  items,
  lang
}: {
  open: boolean;
  onClose: () => void;
  items: PaletteItem[];
  lang: 'ar' | 'en';
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!open) return;
    setQ('');
    setActive(0);
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.clearTimeout(t);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const query = q.trim().toLowerCase();

  const rows = useMemo(() => {
    const matches = query
      ? items.filter((i) => i.label.toLowerCase().includes(query) || i.href.toLowerCase().includes(query))
      : items;
    return matches.slice(0, 8);
  }, [items, query]);

  const canSearch = query.length >= 2;

  if (!open) return null;

  function go(href: string) {
    onClose();
    router.push(href);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    const total = rows.length + (canSearch ? 1 : 0);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((v) => (total === 0 ? 0 : (v + 1) % total));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((v) => (total === 0 ? 0 : (v - 1 + total) % total));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (active < rows.length) {
        const row = rows[active];
        if (row) go(row.href);
      } else if (canSearch) {
        go(`/search?q=${encodeURIComponent(q.trim())}`);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  }

  return (
    <div className="v4-scrim" onClick={onClose} role="presentation">
      <div
        className="v4-palette"
        role="dialog"
        aria-modal="true"
        aria-label={lang === 'ar' ? 'البحث الشامل' : 'Global search'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/[0.07] px-4">
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-gold-300" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            className="v4-palette__input !border-0 !px-0"
            placeholder={lang === 'ar' ? 'ابحث في المنصة أو انتقل إلى صفحة…' : 'Search the platform or jump to a page…'}
            aria-label={lang === 'ar' ? 'بحث' : 'Search'}
          />
          <span className="v4-kbd shrink-0">ESC</span>
        </div>

        <div className="max-h-[52vh] overflow-y-auto py-2">
          {rows.length > 0 && (
            <p className="px-4 pb-1 pt-1 text-[9.5px] font-extrabold uppercase tracking-[0.28em] text-white/25">
              {lang === 'ar' ? 'انتقل إلى' : 'Jump to'}
            </p>
          )}
          {rows.map((row, i) => (
            <div
              key={row.href}
              className="v4-palette__row"
              data-active={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => go(row.href)}
              role="button"
              tabIndex={-1}
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.03] text-gold-300">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d={row.icon} />
                </svg>
              </span>
              <span className="min-w-0 flex-1 truncate">{row.label}</span>
              <span className="shrink-0 text-[10.5px] text-white/25">{row.group}</span>
            </div>
          ))}

          {canSearch && (
            <div
              className={cn('v4-palette__row mt-1 border-t border-white/[0.06] pt-3')}
              data-active={active === rows.length}
              onMouseEnter={() => setActive(rows.length)}
              onClick={() => go(`/search?q=${encodeURIComponent(q.trim())}`)}
              role="button"
              tabIndex={-1}
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-gold-500/40 bg-gold-500/10 text-gold-200">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
              </span>
              <span className="min-w-0 flex-1 truncate">
                {lang === 'ar' ? `ابحث عن «${q.trim()}»` : `Search for “${q.trim()}”`}
              </span>
              <span className="v4-kbd shrink-0">↵</span>
            </div>
          )}

          {rows.length === 0 && !canSearch && (
            <p className="px-4 py-6 text-center text-xs text-white/35">
              {lang === 'ar' ? 'اكتب حرفين على الأقل للبحث.' : 'Type at least two characters to search.'}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.07] px-4 py-2 text-[10px] text-white/30">
          <span className="flex items-center gap-2">
            <span className="v4-kbd">↑</span>
            <span className="v4-kbd">↓</span>
            {lang === 'ar' ? 'تنقل' : 'navigate'}
            <span className="v4-kbd ms-2">↵</span>
            {lang === 'ar' ? 'فتح' : 'open'}
          </span>
          <span>FORTRESS V4</span>
        </div>
      </div>
    </div>
  );
}
