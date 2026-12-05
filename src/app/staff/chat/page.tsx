'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client';
import { EmptyState } from '@/components/v4/EmptyState';

type Channel = { id: string; key: string; kind: string; department: string | null; titleAr: string; titleEn: string };
type Message = {
  id: string;
  body: string | null;
  createdAt: string;
  deletedAt: string | null;
  author: { id: string; username: string; profile: { displayName: string | null } | null };
};
type Member = { userId: string; name: string; department: string; self: boolean };

const AUDIENCE_AR: Record<string, string> = {
  members: 'أعضاء القسم فقط',
  members_and_oversight: 'أعضاء القسم — ويقرأها كذلك من لديه صلاحية إشراف',
  participants: 'أنت والطرف الآخر فقط — لا يقرأها أحد غيركما',
  everyone: 'كل الموظفين يقرؤونها'
};

/**
 * /staff/chat — internal chat, scoped on the server.
 *
 * The page never decides who may read a channel: it lists what the API returns
 * and opens one channel at a time. The header states plainly who else can read
 * the channel you are in, because a channel that looks private and is not is
 * worse than no channel at all.
 */
export default function ChatPage() {
  const [channels, setChannels] = useState<Channel[] | null>(null);
  const [active, setActive] = useState<string>('');
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [canPost, setCanPost] = useState(false);
  const [audience, setAudience] = useState<string>('members');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [team, setTeam] = useState<Member[]>([]);
  const [dmWith, setDmWith] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadChannels = useCallback(async () => {
    try {
      const r = await api<{ channels: Channel[] }>('/api/staff/chat');
      setChannels(r.channels);
      if (!active && r.channels[0]) setActive(r.channels[0].id);
    } catch {
      setChannels([]);
    }
  }, [active]);

  useEffect(() => {
    void loadChannels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    api<{ items: Member[] }>('/api/staff/team')
      .then((r) => setTeam(r.items.filter((m) => !m.self)))
      .catch(() => setTeam([]));
  }, []);

  const loadMessages = useCallback(async (channelId: string) => {
    if (!channelId) return;
    setMessages(null);
    setError(null);
    try {
      const r = await api<{ messages: Message[]; canPost: boolean; audience: string }>(`/api/staff/chat?channelId=${channelId}`);
      setMessages(r.messages);
      setCanPost(r.canPost);
      setAudience(r.audience);
    } catch (e) {
      setMessages([]);
      setCanPost(false);
      setError(e instanceof Error ? e.message : 'تعذّر فتح القناة.');
    }
  }, []);

  useEffect(() => {
    void loadMessages(active);
  }, [active, loadMessages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  async function send() {
    if (!active || body.trim().length === 0) return;
    const text = body;
    setBody('');
    try {
      await api('/api/staff/chat', { method: 'POST', json: { channelId: active, body: text } });
      await loadMessages(active);
    } catch (e) {
      setBody(text);
      setError(e instanceof Error ? e.message : 'تعذّر إرسال الرسالة.');
    }
  }

  async function openDm() {
    if (!dmWith) return;
    try {
      const r = await api<{ channel: Channel }>('/api/staff/chat', { method: 'POST', json: { dmWith } });
      await loadChannels();
      setActive(r.channel.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر فتح المحادثة.');
    }
  }

  const activeChannel = channels?.find((c) => c.id === active) ?? null;

  return (
    <div className="grid gap-3 lg:grid-cols-[240px_1fr]">
      <aside className="panel h-fit p-2">
        <p className="v4-eyebrow px-2 py-1">القنوات</p>
        {channels === null ? (
          <div className="skeleton m-2 h-24" />
        ) : (
          <ul className="flex gap-1 overflow-x-auto pb-1 sm:block sm:space-y-0.5 sm:overflow-visible sm:pb-0">
            {channels.map((c) => (
              <li key={c.id}>
                <button
                  onClick={() => setActive(c.id)}
                  aria-pressed={active === c.id}
                  className={`w-auto shrink-0 whitespace-nowrap rounded-lg px-2.5 py-2 text-start text-[12.5px] transition sm:w-full sm:shrink ${
                    active === c.id ? 'bg-gold-500/[0.14] font-semibold text-gold-100' : 'text-white/60 hover:bg-white/[0.04]'
                  }`}
                >
                  {c.kind === 'direct' ? c.titleAr : c.titleAr}
                  {c.kind === 'announce' ? <span className="ms-2 text-[10px] text-white/50">تعميم</span> : null}
                </button>
              </li>
            ))}
          </ul>
        )}
        {team.length > 0 ? (
          <div className="mt-3 border-t border-white/[0.06] p-2">
            <p className="label">محادثة مباشرة</p>
            <select
              value={dmWith}
              onChange={(e) => setDmWith(e.target.value)}
              aria-label="اختيار موظف لمحادثة مباشرة"
              className="input mt-1 w-full text-xs"
            >
              <option value="">اختر موظفًا</option>
              {team.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name}
                </option>
              ))}
            </select>
            <button onClick={openDm} disabled={!dmWith} className="btn-outline staff-tap mt-2 w-full !py-1.5 text-xs disabled:opacity-40">
              فتح
            </button>
          </div>
        ) : null}
      </aside>

      <section className="panel staff-chat flex min-h-[60vh] flex-col overflow-hidden">
        <header className="border-b border-white/[0.06] p-3">
          <p className="text-[13px] font-semibold text-white/85">{activeChannel?.titleAr ?? 'اختر قناة'}</p>
          <p className="mt-1 text-[10.5px] text-white/55">{AUDIENCE_AR[audience] ?? ''}</p>
        </header>

        <div className="staff-chat__log flex-1 space-y-2 overflow-y-auto p-3">
          {messages === null ? (
            <div className="skeleton h-24 w-full" />
          ) : error ? (
            <EmptyState compact title="لا يمكن فتح هذه القناة" description={error} />
          ) : messages.length === 0 ? (
            <EmptyState compact title="لا رسائل بعد" description="أول رسالة في القناة تبدأ هنا." />
          ) : (
            messages.map((m) => (
              <div key={m.id} className="rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-semibold text-gold-100/80">
                    {m.author.profile?.displayName || m.author.username}
                  </span>
                  <span className="v4-num text-[10px] text-white/45" dir="ltr">
                    {new Date(m.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-white/75">
                  {m.body ?? '— رسالة محذوفة —'}
                </p>
              </div>
            ))
          )}
          <div ref={endRef} />
        </div>

        <footer className="border-t border-white/[0.06] p-3">
          {canPost ? (
            <div className="flex items-end gap-2">
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={2}
                maxLength={4000}
                className="input flex-1 resize-y text-sm"
                placeholder="اكتب رسالة…"
                aria-label="نص الرسالة"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
              />
              <button onClick={send} disabled={body.trim().length === 0} className="btn-gold staff-tap disabled:opacity-40">
                إرسال
              </button>
            </div>
          ) : (
            <p className="text-[11.5px] text-white/55">قناة للقراءة فقط بالنسبة لك.</p>
          )}
        </footer>
      </section>
    </div>
  );
}
