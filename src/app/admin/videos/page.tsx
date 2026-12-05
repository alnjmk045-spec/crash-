'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { VideoUploadPanel } from '@/components/admin/VideoUploadPanel';
import { api, fmt, ago, ApiClientError } from '@/lib/client';

type Row = {
  id: string;
  title: string | null;
  caption: string;
  mediaKind: 'VIDEO' | 'IMAGE';
  status: string;
  visibility: string;
  durationSec: number;
  sizeBytes: number | null;
  thumbnailUrl: string | null;
  viewCount: number;
  likeCount: number;
  createdAt: string;
  author: { username: string };
};

const STATUS_LABEL: Record<string, string> = {
  DRAFT: 'قيد المراجعة',
  PUBLISHED: 'منشور',
  BLOCKED: 'محظور',
  REJECTED: 'مرفوض',
  PROCESSING: 'قيد المعالجة',
  DELETED: 'محذوف'
};

export default function AdminVideos() {
  const [status, setStatus] = useState('');
  const { data, loading, error, reload } = useAdminData<{ items: Row[]; drafts: number }>(
    `/api/admin/videos${status ? `?status=${status}` : ''}`
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);

  async function moderate(id: string, next: string) {
    setBusy(id);
    setMsg(null);
    try {
      await api(`/api/admin/videos/${id}`, { method: 'POST', json: { status: next } });
      setMsg(next === 'PUBLISHED' ? 'تم النشر.' : 'تم تحديث الحالة.');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل التحديث');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <AdminHeading
        title="الفيديوهات"
        subtitle="كل رفع جديد بيستنى هنا لحد ما تتنشر"
        action={
          <div className="flex items-center gap-2">
            <select className="input h-9 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">الكل</option>
              <option value="DRAFT">قيد المراجعة</option>
              <option value="PUBLISHED">منشور</option>
              <option value="BLOCKED">محظور</option>
              <option value="REJECTED">مرفوض</option>
            </select>
            <button onClick={() => setShowUpload((v) => !v)} className="btn btn-gold h-9 px-3 text-xs">
              {showUpload ? 'إغلاق الرفع' : 'رفع فيديو'}
            </button>
          </div>
        }
      />

      {data && data.drafts > 0 && (
        <button
          onClick={() => setStatus('DRAFT')}
          className="panel flex w-full items-center justify-between border-gold-500/30 bg-gold-500/[0.07] px-4 py-2.5 text-sm text-gold-200"
        >
          <span>فيه {fmt(data.drafts)} بوست مستني المراجعة</span>
          <span>اعرضهم →</span>
        </button>
      )}

      {showUpload && <VideoUploadPanel onUploaded={reload} />}

      {msg && <p className="text-sm text-gold-300">{msg}</p>}
      <State loading={loading} error={error} empty={!data?.items.length} />

      {data && data.items.length > 0 && (
        <Panel>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[color:var(--line)]">
                  <Th>البوست</Th>
                  <Th>المؤلف</Th>
                  <Th>الحالة</Th>
                  <Th>النوع</Th>
                  <Th>مشاهدات</Th>
                  <Th>أُنشئ</Th>
                  <Th>إجراء</Th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((v) => (
                  <tr key={v.id} className="border-b border-[color:var(--line)]/50">
                    <Td>
                      <div className="flex items-center gap-2">
                        {v.thumbnailUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={v.thumbnailUrl} alt="" className="h-10 w-14 shrink-0 rounded object-cover" />
                        ) : (
                          <div className="h-10 w-14 shrink-0 rounded bg-white/5" />
                        )}
                        <span className="block max-w-[220px] truncate">
                          {v.title || v.caption || '—'}
                        </span>
                      </div>
                    </Td>
                    <Td>@{v.author.username}</Td>
                    <Td>
                      <Badge
                        tone={
                          v.status === 'PUBLISHED'
                            ? 'green'
                            : v.status === 'DRAFT'
                              ? 'amber'
                              : v.status === 'BLOCKED' || v.status === 'REJECTED'
                                ? 'red'
                                : 'muted'
                        }
                      >
                        {STATUS_LABEL[v.status] || v.status}
                      </Badge>
                    </Td>
                    <Td>
                      {v.mediaKind === 'IMAGE' ? 'صورة' : `${v.durationSec}ث`}
                      {v.sizeBytes ? ` · ${Math.round(v.sizeBytes / 1024 / 1024)}MB` : ''}
                    </Td>
                    <Td>{fmt(v.viewCount)}</Td>
                    <Td>{ago(v.createdAt)}</Td>
                    <Td>
                      <div className="flex flex-wrap gap-1">
                        {v.status !== 'PUBLISHED' && (
                          <button
                            disabled={busy === v.id}
                            onClick={() => moderate(v.id, 'PUBLISHED')}
                            className="btn btn-gold h-7 px-2 text-xs"
                          >
                            نشر
                          </button>
                        )}
                        {v.status === 'PUBLISHED' && (
                          <button
                            disabled={busy === v.id}
                            onClick={() => moderate(v.id, 'DRAFT')}
                            className="btn btn-ghost h-7 px-2 text-xs"
                          >
                            رجّعه للمراجعة
                          </button>
                        )}
                        {v.status !== 'BLOCKED' && (
                          <button
                            disabled={busy === v.id}
                            onClick={() => moderate(v.id, 'BLOCKED')}
                            className="btn btn-danger h-7 px-2 text-xs"
                          >
                            حظر
                          </button>
                        )}
                        <Link href={`/v/${v.id}`} className="btn btn-ghost h-7 px-2 text-xs">
                          فتح
                        </Link>
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
  );
}
