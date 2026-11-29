import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { FollowList } from '@/components/FollowList';

export const dynamic = 'force-dynamic';

export default async function FollowersPage({ params }: { params: { username: string } }) {
  const exists = await prisma.user.findUnique({ where: { username: params.username }, select: { id: true } });
  if (!exists) notFound();
  return <FollowList username={params.username} mode="followers" />;
}
