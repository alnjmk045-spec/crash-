'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError, ago } from '@/lib/client';
import { Avatar } from '@/components/Avatar';

type Comment = {
  id: string;
  parentId: string | null;
  body: string;
  createdAt: string;
  author: { id: string; username: string; displayName: string; avatarUrl: string | null; verified: boolean };
};

export function CommentsSection({ postId, signedIn, lang = 'ar', initialCount = 0 }: { postId: string; signedIn: boolean; lang?: 'ar' | 'en'; initialCount?: number }) {
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [body, setBody] = useState('');
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [count, setCount] = useState(initialCount);

  function load() {
    api<{ comments: Comment[] }>(`/api/community/posts/${postId}/comments`)
      .then((r) => setComments(r.comments))
      .catch(() => setComments([]));
  }
  useEffect(load, [postId]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!signedIn || busy || body.trim().length === 0) return;
    setBusy(true);
    setErr('');
    try {
      const r = await api<{ comment: Comment }>(`/api/community/posts/${postId}/comments`, {
        method: 'POST',
        json: { body: body.trim(), parentId: replyTo?.id || '' }
      });
      setComments((c) => [...(c || []), r.comment]);
      setBody('');
      setReplyTo(null);
      setCount((n) => n + 1);
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : lang === 'ar' ? 'تعذّر إضافة التعليق' : 'Could not add the comment');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setErr('');
    try {
      await api(`/api/community/comments/${id}`, { method: 'DELETE' });
      setComments((c) => (c || []).filter((x) => x.id !== id && x.parentId !== id));
      setCount((n) => Math.max(0, n - 1));
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : lang === 'ar' ? 'تعذّر حذف التعليق' : 'Could not delete the comment');
    }
  }

  const top = (comments || []).filter((c) => !c.parentId);
  const repliesOf = (id: string) => (comments || []).filter((c) => c.parentId === id);

  return (
    <section className="space-y-4">
      <h2 className="text-sm font-semibold text-white/80">
        {lang === 'ar' ? 'التعليقات' : 'Comments'} <span className="muted">({count})</span>
      </h2>

      {comments === null ? <div className="skeleton h-16" /> : null}
      {comments && comments.length === 0 ? (
        <p className="muted text-xs">{lang === 'ar' ? 'مفيش تعليقات لسه. كن أول واحد.' : 'No comments yet. Be the first.'}</p>
      ) : null}

      <ul className="space-y-3">
        {top.map((c) => (
          <li key={c.id} className="panel p-3">
            <div className="flex items-start gap-3">
              <Avatar src={c.author.avatarUrl} name={c.author.displayName} size={32} />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-white/70">
                  <span className="font-semibold text-white/90">{c.author.displayName}</span>
                  {c.author.verified ? <span className="text-gold-300"> ✓</span> : null}
                  <span className="muted"> · {ago(c.createdAt, lang)}</span>
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-white/85">{c.body}</p>
                <div className="mt-2 flex items-center gap-3 text-[11px]">
                  <button type="button" className="muted hover:text-gold-300" onClick={() => setReplyTo(c)}>
                    {lang === 'ar' ? 'رد' : 'Reply'}
                  </button>
                  <button type="button" className="muted hover:text-red-300" onClick={() => remove(c.id)}>
                    {lang === 'ar' ? 'حذف' : 'Delete'}
                  </button>
                </div>
                {repliesOf(c.id).length > 0 ? (
                  <ul className="mt-3 space-y-2 border-l border-gold-500/20 pl-3">
                    {repliesOf(c.id).map((r) => (
                      <li key={r.id}>
                        <p className="text-xs text-white/70">
                          <span className="font-semibold text-white/90">{r.author.displayName}</span>
                          <span className="muted"> · {ago(r.createdAt, lang)}</span>
                        </p>
                        <p className="whitespace-pre-wrap break-words text-sm text-white/80">{r.body}</p>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          </li>
        ))}
      </ul>

      {signedIn ? (
        <form onSubmit={send} className="panel space-y-2 p-3">
          {replyTo ? (
            <p className="muted text-[11px]">
              {lang === 'ar' ? 'رد على' : 'Replying to'} {replyTo.author.displayName}
              <button type="button" className="ml-2 text-gold-300" onClick={() => setReplyTo(null)}>
                {lang === 'ar' ? 'إلغاء' : 'cancel'}
              </button>
            </p>
          ) : null}
          <textarea
            className="input min-h-[64px] w-full"
            value={body}
            maxLength={1000}
            onChange={(e) => setBody(e.target.value)}
            placeholder={lang === 'ar' ? 'اكتب تعليق…' : 'Write a comment…'}
          />
          <div className="flex items-center justify-between">
            <span className="muted text-[11px]">{body.length}/1000</span>
            <button type="submit" className="btn-gold text-sm" disabled={busy || body.trim().length === 0}>
              {busy ? (lang === 'ar' ? 'جارٍ الإرسال…' : 'Sending…') : lang === 'ar' ? 'أرسل' : 'Send'}
            </button>
          </div>
          {err ? <p className="text-[11px] text-red-300">{err}</p> : null}
        </form>
      ) : (
        <p className="muted text-xs">{lang === 'ar' ? 'سجّل الدخول عشان تعلّق.' : 'Sign in to comment.'}</p>
      )}
    </section>
  );
}
