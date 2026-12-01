'use client';

import { useAdminData, AdminHeading, Panel, State } from '@/components/admin/AdminUI';
import { fmt } from '@/lib/client';

type Payload = {
  bets24h: number;
  wagered: number;
  paidOut: number;
  hold: number;
  rtp: number;
  openSports: number;
};

export default function AdminCasino() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/casino');

  const tiles = data
    ? [
        { label: 'جولات ٢٤ ساعة', value: fmt(data.bets24h) },
        { label: 'مراهنات ٢٤ ساعة', value: fmt(data.wagered) },
        { label: 'مدفوعات ٢٤ ساعة', value: fmt(data.paidOut) },
        { label: 'هامش المنصة', value: fmt(data.hold) },
        { label: 'RTP الفعلي', value: `${data.rtp}%` },
        { label: 'توقعات رياضية مفتوحة', value: fmt(data.openSports) }
      ]
    : [];

  return (
    <div className="space-y-5">
      <AdminHeading title="الكازينو" subtitle="أداء الألعاب على مدار ٢٤ ساعة — بيانات حقيقية من قاعدة البيانات" />
      <State loading={loading} error={error} />
      {data ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {tiles.map((t) => (
              <div key={t.label} className="luxe-flat p-4">
                <div className="text-[11px] text-white/45">{t.label}</div>
                <div className="mt-1 font-display text-xl font-black gold-text">{t.value}</div>
              </div>
            ))}
          </div>
          <Panel className="text-xs leading-relaxed text-gray-300">
            كل جولة تُسوَّى على الخادم من بذرة عادلة (Provably Fair) وتُسجَّل في سجل النقاط. الهامش المعروض هو الفرق
            بين إجمالي المراهنات والمدفوعات خلال ٢٤ ساعة، وليس ربحًا مضمونًا — النتائج عشوائية داخل حدود RTP المعلنة.
          </Panel>
        </>
      ) : null}
    </div>
  );
}
