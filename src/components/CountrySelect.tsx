'use client';

import { useMemo, useState } from 'react';
import { COUNTRIES, flagOf, getCountry } from '@/lib/countries';

type Props = {
  value: string;
  onChange: (code: string) => void;
  lang?: 'ar' | 'en';
  /** Optional country detected from the connection, shown as a hint. */
  detected?: string | null;
  disabled?: boolean;
  id?: string;
};

/**
 * Searchable country picker with flags.
 *
 * A native <select> cannot render flag emoji reliably on every platform, so we
 * use a button + filtered list. Typing matches the Arabic name, the English
 * name or the ISO code, which makes it usable for both locales.
 */
export function CountrySelect({ value, onChange, lang = 'ar', detected, disabled, id }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = getCountry(value);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.nameAr.includes(query.trim())
    );
  }, [query]);

  const detectedCountry = getCountry(detected);

  return (
    <div className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="input flex w-full items-center gap-2 text-start"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="text-lg leading-none">{selected ? flagOf(selected.code) : '🌐'}</span>
        <span className="flex-1 truncate text-sm">
          {selected ? (lang === 'ar' ? selected.nameAr : selected.nameEn) : lang === 'ar' ? 'اختر الدولة' : 'Select country'}
        </span>
        <span className="text-[10px] text-white/35">{selected?.code ?? ''}</span>
        <span className="text-white/30" aria-hidden>▾</span>
      </button>

      {detectedCountry && detectedCountry.code !== value ? (
        <button
          type="button"
          onClick={() => onChange(detectedCountry.code)}
          className="mt-1.5 flex items-center gap-1.5 text-[11px] text-gold-300/80 hover:text-gold-200"
        >
          <span>{flagOf(detectedCountry.code)}</span>
          <span>
            {lang === 'ar' ? 'الدولة المكتشفة من اتصالك:' : 'Detected from your connection:'}{' '}
            <span className="font-semibold">{lang === 'ar' ? detectedCountry.nameAr : detectedCountry.nameEn}</span>
          </span>
          <span className="rounded bg-gold-500/15 px-1.5 py-0.5 text-[10px]">
            {lang === 'ar' ? 'استخدمها' : 'Use'}
          </span>
        </button>
      ) : null}

      {open && (
        <div className="absolute z-50 mt-1 w-full overflow-hidden rounded-xl border border-[color:var(--line)] bg-[#121212] shadow-2xl">
          <div className="border-b border-white/10 p-2">
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === 'ar' ? 'ابحث عن دولة…' : 'Search country…'}
              className="input h-9 text-sm"
            />
          </div>
          <ul role="listbox" className="max-h-64 overflow-y-auto py-1">
            {results.map((c) => (
              <li key={c.code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={c.code === value}
                  onClick={() => {
                    onChange(c.code);
                    setOpen(false);
                    setQuery('');
                  }}
                  className={`flex w-full items-center gap-2 px-3 py-2 text-start text-sm transition hover:bg-gold-500/10 ${
                    c.code === value ? 'bg-gold-500/15 text-gold-200' : 'text-white/80'
                  }`}
                >
                  <span className="text-base leading-none">{flagOf(c.code)}</span>
                  <span className="flex-1 truncate">{lang === 'ar' ? c.nameAr : c.nameEn}</span>
                  <span className="text-[10px] text-white/30">{c.code}</span>
                </button>
              </li>
            ))}
            {results.length === 0 && (
              <li className="px-3 py-4 text-center text-xs text-white/40">
                {lang === 'ar' ? 'لا نتائج' : 'No results'}
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
