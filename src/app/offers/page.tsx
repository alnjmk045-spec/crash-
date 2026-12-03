import type { Metadata } from 'next';
import { OffersClient } from '@/components/offers/OffersClient';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'العروض' };

export default function OffersPage() {
  return (
    <main className="container-fx py-8">
      <h1 className="heading text-2xl">العروض</h1>
      <p className="muted mt-1 text-sm">عروض اليوم ووقت انتهاء كل عرض، لحظة بلحظة.</p>
      <OffersClient />
    </main>
  );
}
