'use client';

import { useState } from 'react';

/**
 * Day / month / year for a date of birth, in Arabic and in that order.
 *
 * A native date input renders its placeholder in the browser's locale, which
 * put mm/dd/yyyy in the middle of an Arabic form. Three selects are unambiguous
 * by construction, and the value they hand back is always YYYY-MM-DD, so the
 * server never has to guess which number is the day.
 *
 * Shared by signup and by the one-time confirmation existing accounts get on
 * their next sign-in, so both ask the same question the same way.
 */

/** Arabic month names, January first. */
export const MONTHS_AR = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

/** Newest first. 100 years back is more than anyone signing up needs. */
export const DOB_YEARS = Array.from({ length: 101 }, (_, i) => new Date().getFullYear() - i);

export function DobPicker({
  value,
  onChange,
  hint
}: {
  /** YYYY-MM-DD, or '' while incomplete. */
  value: string;
  onChange: (next: string) => void;
  /** The rule line under the fields. */
  hint?: string;
}) {
  // The three selects keep their own state. Deriving them from `value` alone
  // would drop the first two choices: the parent only holds a complete date, so
  // every partial pick would come back as an empty value and clear the rest.
  const [year, setYear] = useState(() => (value ? value.slice(0, 4) : ''));
  const [month, setMonth] = useState(() => (value ? value.slice(5, 7) : ''));
  const [day, setDay] = useState(() => (value ? value.slice(8, 10) : ''));

  function emit(y: string, m: string, d: string) {
    onChange(y && m && d ? `${y}-${m}-${d}` : '');
  }

  return (
    <div>
      <label className="label">تاريخ الميلاد</label>
      <div className="grid grid-cols-3 gap-2">
        <select
          aria-label="اليوم"
          value={day}
          onChange={(e) => {
            setDay(e.target.value);
            emit(year, month, e.target.value);
          }}
          className="input"
        >
          <option value="">اليوم</option>
          {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0')).map((d) => (
            <option key={d} value={d}>
              {Number(d)}
            </option>
          ))}
        </select>
        <select
          aria-label="الشهر"
          value={month}
          onChange={(e) => {
            setMonth(e.target.value);
            emit(year, e.target.value, day);
          }}
          className="input"
        >
          <option value="">الشهر</option>
          {MONTHS_AR.map((name, i) => {
            const m = String(i + 1).padStart(2, '0');
            return (
              <option key={m} value={m}>
                {name}
              </option>
            );
          })}
        </select>
        <select
          aria-label="السنة"
          value={year}
          onChange={(e) => {
            setYear(e.target.value);
            emit(e.target.value, month, day);
          }}
          className="input"
        >
          <option value="">السنة</option>
          {DOB_YEARS.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>
      </div>
      {hint ? <p className="mt-1 text-[10px] leading-relaxed text-white/30">{hint}</p> : null}
    </div>
  );
}
