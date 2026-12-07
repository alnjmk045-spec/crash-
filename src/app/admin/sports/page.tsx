'use client';

import { useState } from 'react';
import { Isolate, Ratio } from '@/components/Ratio';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { api, fmt, ago, ApiClientError } from '@/lib/client';
import { SPORTS_ENABLED } from '@/lib/feature-flags';

type Event = {
  id: string;
  league: string;
  leagueAr: string | null;
  homeTeam: string;
  awayTeam: string;
  startsAt: string;
  status: string;
  oddsHome: number;
  oddsDraw: number;
  oddsAway: number;
  homeScore: number | null;
  awayScore: number | null;
};

type Payload = { items: Event[]; openPredictions: number };

export default function AdminSports() {
  const { data, loading, error, reload } = useAdminData<Payload>('/api/admin/sports');
  const [scores, setScores] = useState<Record<string, { h: string; a: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  if (!SPORTS_ENABLED) {
    return (
      <Panel>
        <AdminHeading title="الرياضة" subtitle="القسم مخفي حالياً بقرار المالك" />
      </Panel>
    );
  }

  async function settle(id: string) {
    const s = scores[id];
    if (!s) return;
    setBusy(id);
    setMsg('');
    try {
      await api('/api/admin/sports', {
        method: 'POST',
        json: { action: 'settle', eventId: id, homeScore: Number(s.h), awayScore: Number(s.a) }
      });
      setMsg('تمت تسوية الحدث ودفع التوقعات الفائزة من محفظة DEMO.');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشلت التسوية');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <AdminHeading
        title="الرياضة"
        subtitle={`${fmt(data?.openPredictions ?? 0)} توقع مفتوح · تسوية يدوية بنتائج حقيقية`}
      />
      <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">
        قسم رياضة تجريبي بالكامل: الرهانات من محفظة DEMO فقط ولا تُسحب نقدًا. لا تُنشئ أحداثًا حقيقية قبل اعتماد
        التراخيص.
      </div>
      {msg ? <p className="text-xs text-gold-300">{msg}</p> : null}
      <State loading={loading} error={error} empty={!data?.items.length} />
      {data && data.items.length > 0 ? (
        <Panel>
          <table className="w-full">
            <thead>
              <tr>
                <Th>الحدث</Th>
                <Th>الدوري</Th>
                <Th>البداية</Th>
                <Th>1 / X / 2</Th>
                <Th>النتيجة</Th>
                <Th>الحالة</Th>
                <Th>تسوية</Th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((e) => (
                <tr key={e.id} className="border-t border-white/5">
                  <Td>
                    {e.homeTeam} × {e.awayTeam}
                  </Td>
                  <Td className="text-xs">{e.leagueAr || e.league}</Td>
                  <Td className="text-xs text-gray-500">{ago(e.startsAt)}</Td>
                  <Td className="font-mono text-xs">
                    <Isolate>{e.oddsHome} / {e.oddsDraw} / {e.oddsAway}</Isolate>
                  </Td>
                  <Td>{e.homeScore === null ? '—' : `${e.homeScore} - ${e.awayScore}`}</Td>
                  <Td>
                    <Badge tone={e.status === 'SETTLED' ? 'green' : e.status === 'LIVE' ? 'amber' : 'muted'}>
                      {e.status}
                    </Badge>
                  </Td>
                  <Td>
                    {e.status === 'SETTLED' ? (
                      <span className="text-xs text-gray-500">مُسوّى</span>
                    ) : (
                      <div className="flex items-center gap-1">
                        <input
                          className="input h-7 w-12 text-xs"
                          placeholder="H"
                          value={scores[e.id]?.h ?? ''}
                          onChange={(ev) =>
                            setScores((p) => ({ ...p, [e.id]: { h: ev.target.value, a: p[e.id]?.a ?? '' } }))
                          }
                        />
                        <input
                          className="input h-7 w-12 text-xs"
                          placeholder="A"
                          value={scores[e.id]?.a ?? ''}
                          onChange={(ev) =>
                            setScores((p) => ({ ...p, [e.id]: { h: p[e.id]?.h ?? '', a: ev.target.value } }))
                          }
                        />
                        <button
                          className="btn-outline text-xs"
                          disabled={busy === e.id}
                          onClick={() => settle(e.id)}
                        >
                          {busy === e.id ? '…' : 'تسوية'}
                        </button>
                      </div>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      ) : null}
    </div>
  );
}
