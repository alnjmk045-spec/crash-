'use client';

import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { fmt, ago } from '@/lib/client';
import { GAMES, GAME_CATEGORIES } from '@/lib/games/registry';
import { ARCADE_CATALOG } from '@/lib/games/ensure';

type Payload = {
  byKind: { game: string; _count: { _all: number }; _sum: { betPoints: number | null; payoutPoints: number | null } }[];
  recent: {
    id: string;
    game: string;
    betPoints: number;
    payoutPoints: number;
    multiplier: number;
    createdAt: string;
    user: { username: string };
  }[];
  total: number;
};

export default function AdminGames() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/games');
  const plays = new Map((data?.byKind ?? []).map((r) => [r.game, r]));

  return (
    <div className="space-y-5">
      <AdminHeading
        title="الألعاب"
        // Two catalogues, and the screen used to count only the first: the
        // member app also carries the arcade catalogue, which lives in code.
        subtitle={`${GAMES.length} لعبة كازينو · ${ARCADE_CATALOG.length} لعبة أركيد في الكتالوج · ${fmt(data?.total ?? 0)} جولة مسجّلة`}
      />

      {GAME_CATEGORIES.map((cat) => (
        <div key={cat.key}>
          <h3 className="mb-2 text-sm font-bold text-gold-300">{cat.titleAr}</h3>
          <Panel>
            <table className="w-full">
              <thead>
                <tr>
                  <Th>اللعبة</Th>
                  <Th>النوع</Th>
                  <Th>RTP</Th>
                  <Th>جولات</Th>
                  <Th>مراهنات</Th>
                  <Th>مدفوعات</Th>
                  <Th>الحالة</Th>
                </tr>
              </thead>
              <tbody>
                {GAMES.filter((g) => g.category === cat.key).map((g) => {
                  const row = plays.get(g.casinoKind ?? '');
                  return (
                    <tr key={g.slug} className="border-t border-white/5">
                      <Td>
                        <span className="me-1">{g.icon}</span>
                        {g.titleAr}
                      </Td>
                      <Td>{g.mode === 'casino' ? 'حظ' : 'مهارة'}</Td>
                      <Td>{g.rtp}</Td>
                      <Td>{row ? fmt(row._count._all) : '—'}</Td>
                      <Td>{row ? fmt(row._sum.betPoints ?? 0) : '—'}</Td>
                      <Td>{row ? fmt(row._sum.payoutPoints ?? 0) : '—'}</Td>
                      <Td>
                        <Badge tone="green">مفعّل</Badge>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Panel>
        </div>
      ))}

      <div>
        <h3 className="mb-2 text-sm font-bold text-gold-300">آخر الجولات</h3>
        <State loading={loading} error={error} empty={!data?.recent.length} />
        {data && data.recent.length > 0 ? (
          <Panel>
            <table className="w-full">
              <thead>
                <tr>
                  <Th>اللاعب</Th>
                  <Th>اللعبة</Th>
                  <Th>الرهان</Th>
                  <Th>المضاعف</Th>
                  <Th>الدفع</Th>
                  <Th>الوقت</Th>
                </tr>
              </thead>
              <tbody>
                {data.recent.map((r) => (
                  <tr key={r.id} className="border-t border-white/5">
                    <Td>@{r.user.username}</Td>
                    <Td>{r.game}</Td>
                    <Td>{fmt(r.betPoints)}</Td>
                    <Td>{r.multiplier}×</Td>
                    <Td className={r.payoutPoints > r.betPoints ? 'text-emerald-300' : 'text-gray-400'}>
                      {fmt(r.payoutPoints)}
                    </Td>
                    <Td className="text-xs text-gray-500">{ago(r.createdAt)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        ) : null}
      </div>
    </div>
  );
}
