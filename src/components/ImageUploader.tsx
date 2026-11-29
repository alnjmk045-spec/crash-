'use client';

import { useRef, useState } from 'react';
import { Avatar } from '@/components/Avatar';

type Props = {
  value: string;
  onChange: (value: string) => void;
  /** Target output width in pixels. */
  width?: number;
  height?: number;
  label: string;
  hint?: string;
  shape?: 'circle' | 'banner';
  name?: string;
};

/**
 * Picks a picture from the device, shrinks it on the client, and hands back an
 * inline data URL. Resizing in the browser means uploads work even when no
 * external storage is configured, and keeps the payload small enough to store.
 */
export function ImageUploader({
  value,
  onChange,
  width = 512,
  height = 512,
  label,
  hint,
  shape = 'circle',
  name = 'F'
}: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleFile(file: File) {
    setError('');
    if (!file.type.startsWith('image/')) {
      setError('الملف لازم يكون صورة');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setError('الصورة كبيرة جدًا — الحد 12 ميجابايت');
      return;
    }
    setBusy(true);
    try {
      const dataUrl = await resize(file, width, height);
      onChange(dataUrl);
    } catch {
      setError('تعذّر قراءة الصورة — جرّب صورة تانية');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <label className="label">{label}</label>
      <div className="flex items-center gap-3">
        <div className="shrink-0">
          {shape === 'circle' ? (
            <Avatar src={value || null} name={name} size={64} />
          ) : (
            <span className="block h-16 w-28 overflow-hidden rounded-xl border border-gold-500/25 bg-ink-900">
              {value ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={value} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="grid h-full w-full place-items-center text-[10px] text-white/30">بدون غلاف</span>
              )}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              className="btn btn-ghost h-9 text-xs"
            >
              {busy ? 'جارٍ المعالجة…' : 'اختر صورة من جهازك'}
            </button>
            {value && (
              <button
                type="button"
                onClick={() => onChange('')}
                className="btn btn-ghost h-9 text-xs text-red-300"
              >
                إزالة
              </button>
            )}
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-white/40">
            {error || hint || 'JPG أو PNG أو WebP — الصورة تتصغّر تلقائيًا قبل الرفع.'}
          </p>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = '';
        }}
      />
    </div>
  );
}

/** Draw the picture onto a canvas at the target size and export as JPEG. */
function resize(file: File, maxW: number, maxH: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('decode'));
      img.onload = () => {
        const scale = Math.min(1, Math.max(maxW / img.width, maxH / img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('canvas'));
        ctx.drawImage(img, 0, 0, w, h);
        // Quality steps down until the payload is comfortably small.
        let out = canvas.toDataURL('image/jpeg', 0.86);
        if (out.length > 600_000) out = canvas.toDataURL('image/jpeg', 0.7);
        if (out.length > 600_000) out = canvas.toDataURL('image/jpeg', 0.55);
        resolve(out);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
