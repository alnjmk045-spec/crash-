'use client';
import { useSearchParams } from 'next/navigation';
import ThemedSlotClient from '@/components/casino/ThemedSlotClient';

export default function Preview() {
  const g = useSearchParams().get('g') === 'crystal' ? 'CRYSTAL' : 'OLYMPUS';
  return (
    <div style={{ maxWidth: 480, margin: '0 auto', padding: 12, background: '#05060f', minHeight: '100vh' }}>
      <ThemedSlotClient
        kind={g}
        initialBalance={50000}
        limits={{ minBet: 10, maxBet: 10000, maxDailyLoss: 5000 } as any}
        seedHash="previewseedhash0000"
        clientSeed="preview"
        lang="ar"
      />
    </div>
  );
}
