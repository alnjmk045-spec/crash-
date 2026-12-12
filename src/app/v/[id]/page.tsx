import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import type { Metadata } from 'next';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { videoInclude, decorateForViewer, visibilityWhere, isPublicAuthor } from '@/lib/videos';
import { WatchStage, type WatchVideo } from '@/components/WatchStage';
import { VideoCard, type FeedVideo } from '@/components/VideoCard';
import { AdSlot } from '@/components/AdSlot';
import { AdsterraNativeBanner } from '@/components/Adsterra';
import { TrackView } from '@/components/community/TrackView';
import { OG_IMAGE, OG_IMAGE_URL, SITE_URL } from '@/lib/site';
import { ownThumbnail } from '@/lib/thumbnails';

export const dynamic = 'force-dynamic';

type Params = { params: { id: string } };

async function loadVideo(id: string) {
  const viewer = await getCurrentUser().catch(() => null);
  const video = await prisma.video.findUnique({ where: { id }, include: videoInclude }).catch(() => null);

  if (!video || video.status === 'DELETED') return null;
  // A draft, a rejected post or a blocked one is not public: only its author
  // can open the link. Staff review it in the admin panel instead.
  if (video.status !== 'PUBLISHED' && video.authorId !== viewer?.id) return null;
  if (video.visibility === 'PRIVATE' && video.authorId !== viewer?.id) return null;
  // A public post by an account that is not public content (the owner, staff,
  // the owner's own test sign-ups) does not open by link either.
  if (!isPublicAuthor(video.author) && video.authorId !== viewer?.id) return null;

  return { video, viewer };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const found = await loadVideo(params.id);
  // notFound() here, not a friendly title: metadata resolves before the page
  // starts streaming, so this is the only place that can answer a real 404.
  if (!found) notFound();

  const { video } = found;
  const title = video.title?.slice(0, 70) || video.caption?.slice(0, 70) || `فيديو @${video.author.username}`;
  const description = video.caption?.slice(0, 160) || 'شاهد الفيديو على FORTRESS V4.0';
  // The thumbnail is ours now: a stock photo resolves to the copy bundled in
  // /public, so a shared link never depends on a third-party host.
  const local = video.thumbnailUrl ? ownThumbnail(video.thumbnailUrl) : null;
  const image = local ? (local.startsWith('/') ? `${SITE_URL}${local}` : local) : OG_IMAGE_URL;

  return {
    title,
    description,
    alternates: { canonical: `/v/${video.id}` },
    openGraph: {
      type: 'video.other',
      title,
      description,
      url: `/v/${video.id}`,
      images: video.thumbnailUrl ? [{ url: image }] : [OG_IMAGE]
    },
    twitter: { card: 'summary_large_image', title, description, images: image ? [image] : undefined }
  };
}

export default async function WatchPage({ params }: Params) {
  const found = await loadVideo(params.id);
  if (!found) notFound();

  const { video, viewer } = found;
  // One language per screen: the same cookie the shell reads decides this page.
  const lang: 'ar' | 'en' = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const [decorated] = await decorateForViewer([video], viewer?.id);
  const watch = decorated as unknown as WatchVideo;

  // Related clips: never the clip itself, and never something this viewer has
  // already watched. Falls back to the plain ranking if everything is seen.
  const unseenFilter = viewer?.id ? { views: { none: { userId: viewer.id } } } : {};
  const base = { ...visibilityWhere(viewer?.id), id: { not: video.id } };

  let related = await prisma.video
    .findMany({
      where: { ...base, ...unseenFilter } as never,
      include: videoInclude,
      orderBy: [{ viewCount: 'desc' }, { likeCount: 'desc' }],
      take: 8
    })
    .catch(() => []);

  if (related.length === 0) {
    related = await prisma.video
      .findMany({
        where: base as never,
        include: videoInclude,
        orderBy: [{ viewCount: 'desc' }, { likeCount: 'desc' }],
        take: 8
      })
      .catch(() => []);
  }

  const relatedVideos = (await decorateForViewer(related, viewer?.id)) as unknown as FeedVideo[];

  return (
    <div className="container-fx py-6">
      <TrackView
        kind="video"
        targetId={video.id}
        title={video.title || video.caption || `فيديو @${video.author.username}`}
        href={`/v/${video.id}`}
      />
      <nav className="mb-4 flex items-center gap-2 text-[11px] text-white/40">
        <Link href="/" className="hover:text-gold-300">الرئيسية</Link>
        <span>/</span>
        <Link href="/shorts" className="hover:text-gold-300">شورتس</Link>
        <span>/</span>
        <span className="truncate text-white/60">@{watch.author.username}</span>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <WatchStage video={watch} />
        </div>

        <aside className="space-y-4">
          <div className="panel p-4">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-400" />
              فيديوهات جديدة لك
            </h2>
            {relatedVideos.length === 0 ? (
              <p className="py-6 text-center text-xs text-white/40">
                شاهدت كل الفيديوهات المتاحة 👑 ارجع بعد شوية.
              </p>
            ) : (
              <div className="space-y-2.5">
                {relatedVideos.slice(0, 5).map((v) => (
                  <Link
                    key={v.id}
                    href={`/v/${v.id}`}
                    className="flex gap-2.5 rounded-xl p-1.5 transition hover:bg-white/[0.04]"
                  >
                    <span className="relative block h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-ink-900">
                      {v.thumbnailUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={ownThumbnail(v.thumbnailUrl)} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <video src={v.playbackUrl} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-xs font-medium leading-snug text-white/90">{v.caption}</span>
                      <span className="mt-1 block text-[10px] text-white/40">
                        @{v.author.username} · {v.viewCount.toLocaleString('ar-EG')} مشاهدة
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <AdSlot placement="FEED" />
          <AdsterraNativeBanner className="mt-4" />
        </aside>
      </div>

      {relatedVideos.length > 0 && (
        <section className="mt-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="heading text-lg">اكتشف المزيد</h2>
            <Link href="/shorts" className="text-xs text-gold-300 hover:underline">كل الشورتس ←</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {relatedVideos.slice(0, 8).map((v) => (
              <VideoCard key={v.id} video={v} lang={lang} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
