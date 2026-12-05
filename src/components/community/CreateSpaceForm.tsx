'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

/** Create a group or a forum. Kind is fixed by the page that renders it. */
export function CreateSpaceForm({ kind, lang = 'ar' }: { kind: 'GROUP' | 'FORUM'; lang?: 'ar' | 'en' }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState('PUBLIC');
  const [icon, setIcon] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || name.trim().length < 2) return;
    setBusy(true);
    setErr('');
    try {
      const r = await api<{ space: { slug: string } }>('/api/community/spaces', {
        method: 'POST',
        json: { name: name.trim(), description: description.trim(), kind, visibility, icon }
      });
      router.push(`/community/${kind === 'FORUM' ? 'forums' : 'groups'}/${r.space.slug}`);
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : lang === 'ar' ? 'تعذّر إنشاء المساحة' : 'Could not create the space');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="panel space-y-3 p-4">
      <label className="block text-xs">
        <span className="muted">{lang === 'ar' ? 'الاسم' : 'Name'}</span>
        <input className="input mt-1 w-full" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={lang === 'ar' ? 'اسم المجموعة' : 'Group name'} />
      </label>
      <label className="block text-xs">
        <span className="muted">{lang === 'ar' ? 'وصف قصير' : 'Short description'}</span>
        <textarea className="input mt-1 min-h-[72px] w-full" value={description} maxLength={600} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs">
          <span className="muted">{lang === 'ar' ? 'أيقونة' : 'Icon'}</span>
          <input className="input mt-1 h-9 w-16 text-center" value={icon} maxLength={4} onChange={(e) => setIcon(e.target.value)} placeholder="👥" />
        </label>
        <label className="text-xs">
          <span className="muted">{lang === 'ar' ? 'الظهور' : 'Visibility'}</span>
          <select className="input mt-1 h-9 text-xs" value={visibility} onChange={(e) => setVisibility(e.target.value)}>
            <option value="PUBLIC">{lang === 'ar' ? 'عام — أي عضو يقرأ' : 'Public — any member reads'}</option>
            <option value="RESTRICTED">{lang === 'ar' ? 'للأعضاء فقط' : 'Members only'}</option>
          </select>
        </label>
        <button type="submit" className="btn-gold ml-auto text-sm" disabled={busy || name.trim().length < 2}>
          {busy ? (lang === 'ar' ? 'جارٍ الإنشاء…' : 'Creating…') : lang === 'ar' ? 'أنشئ' : 'Create'}
        </button>
      </div>
      {err ? <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{err}</p> : null}
    </form>
  );
}
