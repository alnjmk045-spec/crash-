'use client';

import Link from 'next/link';
import { AdminHeading, Badge, Panel, State, Td, Th, useAdminData } from '@/components/admin/AdminUI';
import { ago, fmt } from '@/lib/client';

type Payload = {
  storage: { configured: boolean };
  totals: { videos: number; bytes: number; seconds: number; creatives: number; creativeThumbs: number; campaignsWithMedia: number; brokenPlayback: number; missingThumbnails: number };
  byProvider: { provider: string; videos: number; bytes: number }[];
  byStatus: { status: string; count: number }[];
  recent: { id: string; title: string | null; mediaKind: string; provider: string; username: string; sizeBytes: number | null; durationSec: number; hasPlayback: boolean; hasThumb: boolean; createdAt: string }[];
};

function bytes(value: number): string {
  if (!value) return '0';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let n = value;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i += 1;
  }
  return `${n.toFixed(n >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

/** FORTRESS CLOUD + MEDIA: one inventory for every asset the platform stores. */
export default function AdminMediaPage() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/media');

  return (
    <div className="space-y-4">
      <AdminHeading
        title="CLOUD + MEDIA — الوسائط والتخزين"
        subtitle="كل ملف عندنا: فيديوهات، صور إعلانات، وأحجامها — وأي ملف مكسور فعلًا"
        action={<Link href="/admin/videos" className="btn-outline text-xs">إدارة الفيديوهات</Link>}
      />

      {data && !data.storage.configured && (
        <Panel className="border-amber-500/30">
          <p className="text-sm font-semibold text-amber-200">التخزين مش متظبط</p>
          <p className="mt-1 text-xs text-amber-100/70">مفاتيح التخزين ناقصة، يعني الرفع الجديد مش هينجح. الملفات القديمة زي ما هي.</p>
        </Panel>
      )}

      <State loading={loading} error={error} empty={!loading && !error && !data?.recent.length} />

      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'فيديوهات', value: fmt(data.totals.videos), hint: `${bytes(data.totals.bytes)} إجمالي` },
              { label: 'صور إعلانات', value: fmt(data.totals.creatives), hint: `${fmt(data.totals.creativeThumbs)} بصورة مصغّرة` },
              { label: 'بدون رابط تشغيل', value: fmt(data.totals.brokenPlayback), hint: 'منشور ومش بيتشغّل' },
              { label: 'بدون صورة مصغّرة', value: fmt(data.totals.missingThumbnails), hint: 'شكل ناقص في الواجهة' }
            ].map((k) => (
              <Panel key={k.label} className="p-3.5">
                <p className="text-[11px] text-white/45">{k.label}</p>
                <p className="mt-1 text-2xl font-bold text-gold-300" dir="ltr">{k.value}</p>
                <p className="mt-0.5 text-[10px] text-white/35">{k.hint}</p>
              </Panel>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel>
              <h3 className="mb-2 text-sm font-semibold text-white/80">التخزين حسب المزوّد</h3>
              {data.byProvider.length === 0 ? (
                <p className="py-4 text-center text-xs text-white/40">مفيش ملفات.</p>
              ) : (
                <table className="w-full border-collapse">
                  <thead><tr><Th>المزوّد</Th><Th>ملفات</Th><Th>الحجم</Th></tr></thead>
                  <tbody>
                    {data.byProvider.map((p) => (
                      <tr key={p.provider} className="border-t border-white/[0.06]">
                        <Td><span dir="ltr">{p.provider}</span></Td>
                        <Td>{fmt(p.videos)}</Td>
                        <Td><span dir="ltr">{bytes(p.bytes)}</span></Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Panel>

            <Panel>
              <h3 className="mb-2 text-sm font-semibold text-white/80">التوزيع حسب الحالة</h3>
              <div className="flex flex-wrap gap-2">
                {data.byStatus.map((s) => (
                  <span key={s.status} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs">
                    <span className="text-white/50" dir="ltr">{s.status}</span> <span className="font-bold text-gold-300" dir="ltr">{fmt(s.count)}</span>
                  </span>
                ))}
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-white/40">
                الحجم بييجي من حجم الملف المسجّل وقت الرفع. الملفات المرفوعة قبل ما الحجم يتسجل مش بتدخل في الإجمالي.
              </p>
            </Panel>
          </div>

          <Panel>
            <h3 className="mb-2 text-sm font-semibold text-white/80">آخر الملفات</h3>
            <table className="w-full border-collapse">
              <thead><tr><Th>الملف</Th><Th>الصاحب</Th><Th>النوع</Th><Th>الحجم</Th><Th>المدة</Th><Th>الحالة</Th><Th>الوقت</Th></tr></thead>
              <tbody>
                {data.recent.map((v) => (
                  <tr key={v.id} className="border-t border-white/[0.06]">
                    <Td>
                      <div className="max-w-[240px] truncate whitespace-normal">{v.title || v.id.slice(0, 8)}</div>
                    </Td>
                    <Td className="text-xs" ><span dir="ltr">@{v.username}</span></Td>
                    <Td className="text-xs text-white/60">{v.mediaKind}</Td>
                    <Td className="text-xs text-white/60"><span dir="ltr">{v.sizeBytes ? bytes(v.sizeBytes) : '—'}</span></Td>
                    <Td className="text-xs text-white/60"><span dir="ltr">{v.durationSec}s</span></Td>
                    <Td>
                      <div className="flex gap-1">
                        {!v.hasPlayback && <Badge tone="red">بدون تشغيل</Badge>}
                        {!v.hasThumb && <Badge tone="amber">بدون صورة</Badge>}
                        {v.hasPlayback && v.hasThumb && <Badge tone="green">سليم</Badge>}
                      </div>
                    </Td>
                    <Td className="text-xs text-white/45">{ago(v.createdAt)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[11px] text-white/40">الحذف مش من هنا: الفيديو بيتشال من صفحة الفيديوهات، وده بيسيب أثر واضح في سجل العمليات.</p>
          </Panel>
        </>
      )}
    </div>
  );
}
