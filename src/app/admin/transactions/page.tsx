'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { fmt, ago } from '@/lib/client';

type WalletEntry = {
  id: string;
  kind: string;
  delta: number;
  balanceAfter: number;
  reason: string;
  refType: string | null;
  refId: string | null;
  note: string | null;
  createdAt: string;
  account: { user: { username: string } };
};

type PointsEntry = {
  id: string;
  amount: number;
  reason: string;
  balanceAfter: number;
  note: string | null;
  createdAt: string;
  user: { username: string };
};

type Payload = { walletEntries: WalletEntry[]; pointsEntries: PointsEntry[] };

const REASON: Record<string, string> = {
  ADMIN_ADJUSTMENT: 'تعديل إداري',
  DAILY_CLAIM: 'مكافأة يومية',
  GAME_BET: 'رهان',
  GAME_WIN: 'فوز',
  TRANSFER_IN: 'تحويل وارد',
  TRANSFER_OUT: 'تحويل صادر',
  REFERRAL: 'إحالة',
  ACHIEVEMENT: 'إنجاز',
  VIP_BONUS: 'مكافأة VIP',
  REWARD_REDEEM: 'استبدال نقاط'
};

export default function AdminTransactions() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/transactions');
  const [tab, setTab] = useState<'wallet' | 'points'>('wallet');

  const rows = tab === 'wallet' ? data?.walletEntries ?? [] : data?.pointsEntries ?? [];

  return (
    <div className="space-y-5">
      <AdminHeading
        title="سجل المعاملات"
        subtitle="كل حركة مالية مرتبطة بدفترها — لا تُدمج الدفاتر"
      />

      <div className="flex gap-2">
        <button
          onClick={() => setTab('wallet')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
            tab === 'wallet' ? 'bg-gold-500 text-ink-950' : 'bg-ink-800 text-gray-300'
          }`}
        >
          حركات المحافظ ({data?.walletEntries.length ?? 0})
        </button>
        <button
          onClick={() => setTab('points')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
            tab === 'points' ? 'bg-gold-500 text-ink-950' : 'bg-ink-800 text-gray-300'
          }`}
        >
          دفتر النقاط ({data?.pointsEntries.length ?? 0})
        </button>
      </div>

      <State loading={loading} error={error} empty={rows.length === 0} />

      {rows.length > 0 ? (
        <Panel>
          <table className="w-full">
            <thead>
              <tr>
                <Th>المستخدم</Th>
                {tab === 'wallet' && <Th>الدفتر</Th>}
                <Th>المقدار</Th>
                <Th>الرصيد بعد</Th>
                <Th>السبب</Th>
                <Th>المرجع</Th>
                <Th>الوقت</Th>
              </tr>
            </thead>
            <tbody>
              {tab === 'wallet'
                ? (data?.walletEntries ?? []).map((e) => (
                    <tr key={e.id} className="border-t border-white/5">
                      <Td>@{e.account.user.username}</Td>
                      <Td>
                        <Badge tone={e.kind === 'CASH' ? 'amber' : e.kind === 'REWARD' ? 'gold' : 'muted'}>{e.kind}</Badge>
                      </Td>
                      <Td className={e.delta > 0 ? 'text-emerald-300' : 'text-red-300'}>
                        {e.delta > 0 ? '+' : ''}
                        {fmt(e.delta)}
                      </Td>
                      <Td className="font-mono">{fmt(e.balanceAfter)}</Td>
                      <Td className="text-xs">{REASON[e.reason] ?? e.reason}</Td>
                      <Td className="text-[11px] text-gray-500">
                        {e.refType ? `${e.refType}:${(e.refId ?? '').slice(0, 10)}` : '—'}
                      </Td>
                      <Td className="text-xs text-gray-500">{ago(e.createdAt)}</Td>
                    </tr>
                  ))
                : (data?.pointsEntries ?? []).map((e) => (
                    <tr key={e.id} className="border-t border-white/5">
                      <Td>@{e.user.username}</Td>
                      <Td className={e.amount > 0 ? 'text-emerald-300' : 'text-red-300'}>
                        {e.amount > 0 ? '+' : ''}
                        {fmt(e.amount)}
                      </Td>
                      <Td className="font-mono">{fmt(e.balanceAfter)}</Td>
                      <Td className="text-xs">{REASON[e.reason] ?? e.reason}</Td>
                      <Td className="text-[11px] text-gray-500">{e.note ?? '—'}</Td>
                      <Td className="text-xs text-gray-500">{ago(e.createdAt)}</Td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </Panel>
      ) : null}

      <p className="text-[11px] leading-relaxed text-gray-500">
        تُعرض آخر 60 حركة محفظة و40 حركة نقاط. كل حركة غير قابلة للتعديل أو الحذف؛ التصحيح يتم بحركة عكسية جديدة.
      </p>
    </div>
  );
}
