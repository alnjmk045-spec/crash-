'use client';

import { useRouter } from 'next/navigation';
import { Ratio } from '@/components/Ratio';
import { useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

export type SpaceOption = { id: string; name: string; kind: string };

/**
 * Post composer. Works on the community hub (optionally inside a space) and on
 * a forum, where the title is the thread subject.
 */
export function PostComposer({
  spaces = [],
  defaultSpaceId = '',
  requireTitle = false,
  lang = 'ar',
  placeholder
}: {
  spaces?: SpaceOption[];
  defaultSpaceId?: string;
  requireTitle?: boolean;
  lang?: 'ar' | 'en';
  placeholder?: string;
}) {
  const router = useRouter();
  const [body, setBody] = useState('');
  const [title, setTitle] = useState('');
  const [spaceId, setSpaceId] = useState(defaultSpaceId);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const max = 4000;
  const tooLong = body.length > max;
  const canSend = body.trim().length >= 2 && !tooLong && (!requireTitle || title.trim().length >= 3) && !busy;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSend) return;
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const r = await api<{ post: { id: string } }>('/api/community/posts', {
        method: 'POST',
        json: { body: body.trim(), title: title.trim(), spaceId }
      });
      setBody('');
      setTitle('');
      setMsg(lang === 'ar' ? 'تم النشر' : 'Posted');
      router.refresh();
      if (!defaultSpaceId && r.post?.id) router.push(`/community/post/${r.post.id}`);
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : lang === 'ar' ? 'تعذّر النشر' : 'Could not post');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="panel space-y-3 p-4">
      {requireTitle ? (
        <input
          className="input w-full"
          value={title}
          onChange={(e) => setTitle(e.target.value.slice(0, 120))}
          placeholder={lang === 'ar' ? 'عنوان الموضوع' : 'Thread title'}
          maxLength={120}
        />
      ) : null}
      <textarea
        className="input min-h-[96px] w-full resize-y"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={placeholder || (lang === 'ar' ? 'اكتب حاجة للمجتمع…' : 'Share something with the community…')}
      />
      <div className="flex flex-wrap items-center gap-3">
        {spaces.length > 0 ? (
          <select className="input h-9 text-xs" value={spaceId} onChange={(e) => setSpaceId(e.target.value)}>
            <option value="">{lang === 'ar' ? 'بدون مجموعة (عام)' : 'No group (general)'}</option>
            {spaces.map((s) => (
              <option key={s.id} value={s.id}>
                {s.kind === 'FORUM' ? '💬 ' : '👥 '}
                {s.name}
              </option>
            ))}
          </select>
        ) : null}
        <span className={`text-[11px] ${tooLong ? 'text-red-300' : 'muted'}`}>
          <Ratio a={body.length} b={max} />
        </span>
        <button type="submit" className="btn-gold ml-auto text-sm" disabled={!canSend}>
          {busy ? (lang === 'ar' ? 'جارٍ النشر…' : 'Posting…') : lang === 'ar' ? 'انشر' : 'Post'}
        </button>
      </div>
      {err ? <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{err}</p> : null}
      {msg ? <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">{msg}</p> : null}
    </form>
  );
}
