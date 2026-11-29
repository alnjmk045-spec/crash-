'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { api, ago, ApiClientError } from '@/lib/client';
import { UserBadges } from '@/components/UserBadges';

type Item = {
  id: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reason: string;
  proofUrl: string | null;
  adminNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  user: {
    id: string;
    username: string;
    email: string;
    verified: boolean;
    isRoot: boolean;
    role: string;
    createdAt: string;
    profile: { displayName: string; avatarUrl: string | null } | null;
    _count: { followsTo: number; videos: number };
  };
};

type Verified = {
  id: string;
  username: string;
  verifiedAt: string | null;
  isRoot: boolean;
  role: string;
  profile: { displayName: string; avatarUrl: string | null } | null;
};

type Payload = {
  items: Item[];
  verifiedAccounts: Verified[];
  counts: Record<string, number>;
};

export default function AdminVerifications() {
  const { data, loading, error, reload } = useAdminData<Payload>('/api/admin/verifications');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [note, setNote] = useState('');

  async function decide(requestId: string, action: 'approve' | 'reject') {
    setBusy(requestId);
    setMsg(null);
    try {
      await api('/api/admin/verifications', {
        method: 'POST',
        json: { requestId, action, note: note.trim() || undefined }
      });
      setMsg(action === 'approve' ? 'تم التوثيق ✅' : 'تم رفض الطلب');
      setNote('');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل التحديث');
    } finally {
      setBusy(null);
    }
  }

  async function unverify(id: string) {
    setBusy(id);
    setMsg(null);
    try {
      await api(`/api/admin/users/${id}`, { method: 'POST', json: { verified: false } });
      setMsg('تم إلغاء التوثيق');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل التحديث');
    } finally {
      setBusy(null);
    }
  }

  const pending = data?.items.filter((i) => i.status === 'PENDING') ?? [];
  const decided = data?.items.filter((i) => i.status !== 'PENDING') ?? [];

  return (
    <div>
      <AdminHeading title="توثيق الحسابات" subtitle="طلبات الشارة الزرقاء والحسابات الموثّقة" />

      {data && (
        <div className="mb-3 grid grid-cols-3 gap-2">
          {[
            ['قيد المراجعة', data.counts.PENDING ?? 0],
            ['مقبول', data.counts.APPROVED ?? 0],
            ['مرفوض', data.counts.REJECTED ?? 0]
          ].map(([label, value]) => (
            <div key={String(label)} className="panel p-3">
              <p className="muted text-[11px]">{label}</p>
              <p className="mt-0.5 text-lg font-bold gold-text">{value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="panel mb-3 p-3">
        <label className="muted text-xs">ملاحظة تُرسل مع القرار (اختياري)</label>
        <input
          className="input mt-1 h-9 text-xs"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="مثال: محتوى أصلي ومتابعين حقيقيين"
          maxLength={300}
        />
      </div>

      {msg && <p className="mb-2 text-sm text-gold-300">{msg}</p>}
      <State loading={loading} error={error} empty={!data?.items.length} />

      {pending.length > 0 && (
        <Panel>
          <table className="w-full">
            <thead>
              <tr className="border-b border-[color:var(--line)]">
                <Th>الحساب</Th>
                <Th>السبب</Th>
                <Th>متابعين</Th>
                <Th>الطلب</Th>
                <Th>إجراء</Th>
              </tr>
            </thead>
            <tbody>
              {pending.map((r) => (
                <tr key={r.id} className="border-b border-[color:var(--line)]/50 align-top">
                  <Td>
                    <Link href={`/u/${r.user.username}`} className="flex items-center gap-1 font-semibold hover:text-gold-300">
                      {r.user.profile?.displayName || r.user.username}
                      <UserBadges user={r.user} size={13} />
                    </Link>
                    <span className="block text-[11px] text-white/35">@{r.user.username}</span>
                  </Td>
                  <Td className="max-w-xs text-xs leading-relaxed">
                    {r.reason}
                    {r.proofUrl && (
                      <a href={r.proofUrl} target="_blank" rel="noreferrer" className="mt-1 block text-[11px] text-sky-300 hover:underline">
                        إثبات
                      </a>
                    )}
                  </Td>
                  <Td className="text-xs">{r.user._count.followsTo}</Td>
                  <Td className="text-xs">{ago(r.createdAt)}</Td>
                  <Td>
                    <div className="flex flex-wrap gap-1">
                      <button
                        disabled={busy === r.id}
                        onClick={() => decide(r.id, 'approve')}
                        className="btn btn-gold h-7 px-2 text-xs"
                      >
                        توثيق
                      </button>
                      <button
                        disabled={busy === r.id}
                        onClick={() => decide(r.id, 'reject')}
                        className="btn btn-danger h-7 px-2 text-xs"
                      >
                        رفض
                      </button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      {decided.length > 0 && (
        <>
          <h2 className="heading mb-2 mt-6 text-base">طلبات تمت مراجعتها</h2>
          <Panel>
            <table className="w-full">
              <thead>
                <tr className="border-b border-[color:var(--line)]">
                  <Th>الحساب</Th>
                  <Th>الحالة</Th>
                  <Th>ملاحظة</Th>
                  <Th>التاريخ</Th>
                </tr>
              </thead>
              <tbody>
                {decided.map((r) => (
                  <tr key={r.id} className="border-b border-[color:var(--line)]/50">
                    <Td>
                      <Link href={`/u/${r.user.username}`} className="hover:text-gold-300">
                        @{r.user.username}
                      </Link>
                    </Td>
                    <Td>
                      <Badge tone={r.status === 'APPROVED' ? 'green' : 'red'}>{r.status}</Badge>
                    </Td>
                    <Td className="text-xs text-white/50">{r.adminNote || '—'}</Td>
                    <Td className="text-xs">{r.reviewedAt ? ago(r.reviewedAt) : '—'}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </>
      )}

      {data && data.verifiedAccounts.length > 0 && (
        <>
          <h2 className="heading mb-2 mt-6 text-base">حسابات موثّقة ({data.verifiedAccounts.length})</h2>
          <Panel>
            <table className="w-full">
              <thead>
                <tr className="border-b border-[color:var(--line)]">
                  <Th>الحساب</Th>
                  <Th>الدور</Th>
                  <Th>تاريخ التوثيق</Th>
                  <Th>إجراء</Th>
                </tr>
              </thead>
              <tbody>
                {data.verifiedAccounts.map((u) => (
                  <tr key={u.id} className="border-b border-[color:var(--line)]/50">
                    <Td>
                      <Link href={`/u/${u.username}`} className="flex items-center gap-1 hover:text-gold-300">
                        {u.profile?.displayName || u.username}
                        <UserBadges user={u} size={13} />
                      </Link>
                    </Td>
                    <Td className="text-xs">{u.isRoot ? 'مالك المنصة' : u.role}</Td>
                    <Td className="text-xs">{u.verifiedAt ? ago(u.verifiedAt) : '—'}</Td>
                    <Td>
                      <button
                        disabled={busy === u.id}
                        onClick={() => unverify(u.id)}
                        className="btn btn-ghost h-7 px-2 text-xs"
                      >
                        إلغاء التوثيق
                      </button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </>
      )}
    </div>
  );
}
