import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { prisma } from '@/lib/db';
import { resolveReferrer, REFERRAL_JOINEE_POINTS } from '@/lib/referral';
import { OG_IMAGE, OG_IMAGE_URL } from '@/lib/site';
import { verificationMailReachable } from '@/lib/email';
import { Logo } from '@/components/Logo';

type Params = { params: { code: string } };

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const referrer = await resolveReferrer(params.code);
  const title = referrer ? `@${referrer.username} يدعوك إلى FORTRESS` : 'انضم إلى FORTRESS';
  return {
    title,
    // The gift is paid on email verification. A deployment with no mail provider
    // cannot pay it, so the description must not name an amount there.
    description: verificationMailReachable()
      ? `سجّل الآن وأكّد بريدك واحصل على ${REFERRAL_JOINEE_POINTS} نقطة إضافية هدية من الدعوة.`
      : 'سجّل الآن من رابط الدعوة. مكافأة الدعوة بتتصرف بعد تأكيد البريد الإلكتروني.',
    openGraph: {
      title,
      description: 'منصة الفيديو والألعاب — FORTRESS V4.0',
      images: [OG_IMAGE]
    },
    twitter: { card: 'summary_large_image', title, images: [OG_IMAGE_URL] }
  };
}

export default async function JoinPage({ params }: Params) {
  const referrer = await resolveReferrer(params.code);
  if (!referrer) notFound();

  const profile = await prisma.profile.findUnique({
    where: { userId: referrer.id },
    select: { displayName: true, avatarUrl: true }
  });

  const followers = await prisma.follow.count({ where: { followingId: referrer.id } });
  const videos = await prisma.video.count({ where: { authorId: referrer.id } });

  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-10">
      <Logo />

      <div className="panel mt-6 w-full overflow-hidden p-0">
        <div className="h-24 bg-gradient-to-br from-[#f4d47c]/25 via-[#c9a227]/10 to-transparent" />
        <div className="-mt-10 flex flex-col items-center px-6 pb-7">
          {profile?.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.avatarUrl}
              alt={profile.displayName ?? referrer.username}
              className="h-20 w-20 rounded-full border-2 border-[#f4d47c]/60 object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#f4d47c]/60 bg-black/60 text-2xl font-bold text-[#f4d47c]">
              {(profile?.displayName ?? referrer.username).slice(0, 1).toUpperCase()}
            </div>
          )}

          <h1 className="heading mt-3 text-center text-lg">
            {profile?.displayName ?? `@${referrer.username}`}
          </h1>
          <p className="muted text-center text-xs" dir="ltr">@{referrer.username}</p>

          <div className="mt-4 flex gap-5 text-center text-xs">
            <div>
              <div className="text-base font-bold text-white">{followers.toLocaleString('en-US')}</div>
              <div className="text-white/40">متابع</div>
            </div>
            <div>
              <div className="text-base font-bold text-white">{videos.toLocaleString('en-US')}</div>
              <div className="text-white/40">فيديو</div>
            </div>
          </div>

          <div className="mt-6 w-full rounded-2xl border border-[#f4d47c]/25 bg-[#f4d47c]/5 p-4 text-center">
            <p className="text-sm text-white/80">
              سجّل من رابط <strong className="text-[#f4d47c]">@{referrer.username}</strong> واحصل على
            </p>
            {verificationMailReachable() ? (
              <>
                <p className="mt-1 text-2xl font-extrabold text-[#f4d47c]">+{REFERRAL_JOINEE_POINTS} نقطة</p>
                <p className="mt-1 text-[11px] text-white/40">هدية إضافية فوق مكافأة التسجيل، بتتصرف بعد تأكيد بريدك</p>
              </>
            ) : (
              <>
                <p className="mt-1 text-2xl font-extrabold text-[#f4d47c]">هدية دعوة</p>
                <p className="mt-1 text-[11px] text-white/40">بتتصرف بعد ما تأكّد بريدك الإلكتروني</p>
              </>
            )}
          </div>

          <Link
            href={`/register?ref=${encodeURIComponent(params.code)}`}
            className="btn-primary mt-5 w-full text-center"
          >
            إنشاء حساب الآن
          </Link>
          <Link href="/login" className="mt-3 text-xs text-white/50 hover:text-white/80">
            عندي حساب بالفعل — تسجيل الدخول
          </Link>
        </div>
      </div>
    </div>
  );
}
