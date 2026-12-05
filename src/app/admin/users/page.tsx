'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td, usePaged, Pager } from '@/components/admin/AdminUI';
import { api, ago, ApiClientError } from '@/lib/client';
import { SavedViews } from '@/components/admin/SavedViews';
import { UserBadges } from '@/components/UserBadges';
import { flagOf, countryName, isCountryMismatch } from '@/lib/countries';

type Row = {
  id: string;
  email: string;
  username: string;
  role: string;
  status: string;
  isRoot: boolean;
  verified: boolean;
  verifiedAt: string | null;
  pointsBalance: number;
  createdAt: string;
  lastLoginAt: string | null;
  profile: { displayName: string; isCreator: boolean; country: string | null } | null;
  loginSessions: Array<{ ipMasked: string | null; country: string | null; lastSeenAt: string }>;
  _count: { videos: number; followsTo: number };
};

export default function AdminUsers() {
  const [q, setQ] = useState('');
  const { data, loading, error, reload } = useAdminData<{ items: Row[] }>(`/api/admin/users?q=${encodeURIComponent(q)}`);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED' | 'BANNED'>('ALL');
  const pg = usePaged(data?.items, (u) => statusFilter === 'ALL' || u.status === statusFilter, 20);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [resetLink, setResetLink] = useState<{ username: string; link: string; emailed: boolean } | null>(null);
  // Bulk selection. Every bulk action runs the same operation per user and
  // writes one audit row per user, so a batch of ten leaves ten rows.
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  async function makeResetLink(id: string, sendEmail: boolean) {
    setBusy(id);
    setMsg(null);
    try {
      const r = await api<{ link: string; username: string; emailed: boolean }>('/api/admin/reset-link', {
        method: 'POST',
        json: { userId: id, sendEmail }
      });
      setResetLink({ username: r.username, link: r.link, emailed: r.emailed });
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'تعذّر إنشاء الرابط');
    } finally {
      setBusy(null);
    }
  }

  function toggleSelected(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function runBulk(action: string, params: Record<string, unknown> = {}) {
    if (selected.length === 0) return;
    setBulkBusy(true);
    setMsg(null);
    try {
      const r = await api<{ total: number; succeeded: number; failed: number; results: { id: string; ok: boolean; error?: string }[] }>(
        '/api/admin/bulk',
        { method: 'POST', json: { action, ids: selected, params } }
      );
      const failures = r.results.filter((x) => !x.ok);
      setMsg(
        r.failed === 0
          ? `تم تنفيذ الإجراء على ${r.succeeded} حساب، ولكل حساب سطر في سجل العمليات.`
          : `نجح ${r.succeeded} وفشل ${r.failed}: ${failures.slice(0, 3).map((f) => f.error).filter(Boolean).join(' / ')}`
      );
      setSelected([]);
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الإجراء الجماعي');
    } finally {
      setBulkBusy(false);
    }
  }

  async function setStatus(id: string, status: string) {
    setBusy(id);
    setMsg(null);
    try {
      await api(`/api/admin/users/${id}`, { method: 'POST', json: { status } });
      setMsg('تم التحديث.');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل التحديث');
    } finally {
      setBusy(null);
    }
  }

  async function setVerified(id: string, verified: boolean) {
    setBusy(id);
    setMsg(null);
    try {
      await api(`/api/admin/users/${id}`, { method: 'POST', json: { verified } });
      setMsg(verified ? 'تم توثيق الحساب ✅' : 'تم إلغاء التوثيق.');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل تحديث التوثيق');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <AdminHeading
        title="المستخدمون"
        subtitle="عرض وإدارة حالة الحسابات"
        action={
          <form onSubmit={(e) => { e.preventDefault(); reload(); }} className="flex gap-2">
            <input className="input h-9 text-sm" placeholder="بحث بالبريد أو الاسم" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="btn btn-ghost h-9 text-sm">بحث</button>
          </form>
        }
      />
      {msg && <p className="mb-2 text-sm text-gold-300">{msg}</p>}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <select
          className="input h-8 w-auto text-xs"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          aria-label="تصفية بالحالة"
        >
          <option value="ALL">كل الحالات</option>
          <option value="ACTIVE">نشط</option>
          <option value="SUSPENDED">موقوف مؤقتًا</option>
          <option value="BANNED">محظور</option>
        </select>
        <SavedViews
          scope="users"
          current={{ q, status: statusFilter }}
          onApply={(params) => {
            setQ(String(params.q ?? ''));
            const st = String(params.status ?? 'ALL');
            setStatusFilter((['ALL', 'ACTIVE', 'SUSPENDED', 'BANNED'].includes(st) ? st : 'ALL') as typeof statusFilter);
          }}
        />
      </div>
      <State loading={loading} error={error} empty={!data?.items.length} />
      {data && data.items.length > 0 && (
        <>
        <Panel>
          {selected.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-[color:var(--line)] bg-white/5 p-2 text-xs">
              <span className="font-bold">{selected.length} محدد</span>
              <button className="btn btn-ghost h-8 text-xs" disabled={bulkBusy} onClick={() => runBulk('user.verify')}>
                توثيق
              </button>
              <button className="btn btn-ghost h-8 text-xs" disabled={bulkBusy} onClick={() => runBulk('user.unverify')}>
                إلغاء التوثيق
              </button>
              <button className="btn btn-ghost h-8 text-xs" disabled={bulkBusy} onClick={() => runBulk('user.status', { status: 'SUSPENDED' })}>
                إيقاف مؤقت
              </button>
              <button className="btn btn-ghost h-8 text-xs" disabled={bulkBusy} onClick={() => runBulk('user.status', { status: 'ACTIVE' })}>
                تنشيط
              </button>
              <button className="btn btn-ghost h-8 text-xs text-red-300" disabled={bulkBusy} onClick={() => runBulk('user.status', { status: 'BANNED' })}>
                حظر
              </button>
              <button className="btn btn-ghost h-8 text-xs" disabled={bulkBusy} onClick={() => setSelected([])}>
                إلغاء التحديد
              </button>
            </div>
          )}
          <table className="w-full">
            <thead><tr className="border-b border-[color:var(--line)]">
              <Th>
                <input
                  type="checkbox"
                  aria-label="تحديد الكل في الصفحة"
                  checked={pg.rows.length > 0 && pg.rows.every((r) => selected.includes(r.id))}
                  onChange={(e) => setSelected(e.target.checked ? pg.rows.map((r) => r.id) : [])}
                />
              </Th>
              <Th>المستخدم</Th><Th>الدولة / الاتصال</Th><Th>الدور</Th><Th>الحالة</Th><Th>النقاط</Th><Th>فيديوهات</Th><Th>آخر دخول</Th><Th>إجراء</Th>
            </tr></thead>
            <tbody>
              {pg.rows.map((u) => (
                <tr key={u.id} className="border-b border-[color:var(--line)]/50">
                  <Td>
                    <input
                      type="checkbox"
                      aria-label={`تحديد ${u.username}`}
                      checked={selected.includes(u.id)}
                      onChange={() => toggleSelected(u.id)}
                    />
                  </Td>
                  <Td>
                    <div className="flex items-center gap-1 font-medium">
                      {u.profile?.displayName || u.username}
                      <UserBadges user={u} size={13} />
                    </div>
                    <div className="muted text-xs">@{u.username} · {u.email}</div>
                  </Td>
                  <Td>
                    <CountryCell declared={u.profile?.country ?? null} session={u.loginSessions?.[0] ?? null} />
                  </Td>
                  <Td>{u.isRoot ? <Badge tone="gold">المالك</Badge> : u.role}</Td>
                  <Td>
                    <Badge tone={u.status === 'ACTIVE' ? 'green' : u.status === 'SUSPENDED' ? 'amber' : 'red'}>{u.status}</Badge>
                  </Td>
                  <Td>{u.pointsBalance}</Td>
                  <Td>{u._count.videos}</Td>
                  <Td>{u.lastLoginAt ? ago(u.lastLoginAt) : '—'}</Td>
                  <Td>
                    <div className="flex items-center gap-1.5">
                    {u.isRoot ? (
                      <span className="muted text-xs">محمي</span>
                    ) : (
                      <select
                        className="input h-8 text-xs"
                        value={u.status}
                        disabled={busy === u.id}
                        onChange={(e) => setStatus(u.id, e.target.value)}
                      >
                        <option value="ACTIVE">نشط</option>
                        <option value="SUSPENDED">موقوف مؤقتًا</option>
                        <option value="BANNED">محظور</option>
                      </select>
                    )}
                    <button
                      className={`btn h-8 px-2 text-[11px] ${u.verified ? 'btn-ghost' : 'btn-gold'}`}
                      disabled={busy === u.id}
                      onClick={() => setVerified(u.id, !u.verified)}
                      title={u.verified ? 'إلغاء شارة التوثيق' : 'منح شارة التوثيق'}
                    >
                      {u.verified ? '✖ إلغاء التوثيق' : '✔ توثيق'}
                    </button>
                    <button
                      className="btn btn-ghost h-8 px-2 text-[11px]"
                      disabled={busy === u.id}
                      onClick={() => makeResetLink(u.id, true)}
                      title="إنشاء رابط استعادة كلمة المرور وإرساله بالبريد إن أمكن"
                    >
                      🔑 استعادة
                    </button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <Pager page={pg.page} pages={pg.pages} setPage={pg.setPage} />
        </>
      )}

      {resetLink && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setResetLink(null)}>
          <div className="w-full max-w-lg rounded-2xl border border-[color:var(--line)] bg-[color:var(--panel)] p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-1 text-base font-bold">رابط استعادة كلمة المرور</h3>
            <p className="muted mb-3 text-xs">
              @{resetLink.username} · صالح لمدة ساعة · يُستخدم مرة واحدة
              {resetLink.emailed ? ' · أُرسل بالبريد ✅' : ' · لم يُرسل بالبريد (لا يوجد مزوّد مفعّل) — انسخه وأرسله يدويًا'}
            </p>
            <textarea readOnly value={resetLink.link} rows={3} className="input w-full text-xs" />
            <div className="mt-3 flex gap-2">
              <button
                className="btn btn-gold flex-1"
                onClick={() => navigator.clipboard?.writeText(resetLink.link)}
              >
                نسخ الرابط
              </button>
              <button className="btn btn-ghost flex-1" onClick={() => setResetLink(null)}>إغلاق</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Declared country vs. the country the latest session actually came from.
 * A red "مخالف" badge appears only when both are known and different, so an
 * account that picked a country it does not connect from is impossible to miss.
 */
function CountryCell({
  declared,
  session
}: {
  declared: string | null;
  session: { ipMasked: string | null; country: string | null; lastSeenAt: string } | null;
}) {
  const detected = session?.country ?? null;
  const mismatch = isCountryMismatch(declared, detected);

  return (
    <div className="space-y-0.5 text-xs">
      <div className="flex items-center gap-1.5 text-white/75">
        <span className="text-sm leading-none">{flagOf(declared)}</span>
        <span>{countryName(declared)}</span>
        <span className="text-[9px] uppercase tracking-wider text-white/25">مُعلن</span>
      </div>
      <div className={`flex items-center gap-1.5 ${mismatch ? 'text-red-300' : 'text-white/45'}`}>
        <span className="text-sm leading-none">{flagOf(detected)}</span>
        <span>{countryName(detected)}</span>
        <span className="text-[9px] uppercase tracking-wider text-white/25">فعلي</span>
        {mismatch ? <Badge tone="red">مخالف</Badge> : null}
      </div>
      {session?.ipMasked ? (
        <div className="font-mono text-[10px] text-white/30" dir="ltr">
          {session.ipMasked}
        </div>
      ) : null}
    </div>
  );
}
