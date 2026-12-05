'use client';

import Link from 'next/link';

export default function CommunityError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-2xl py-16 text-center">
      <h1 className="display-lg !text-2xl">تعذّر تحميل المجتمع / Community failed to load</h1>
      <p className="muted mt-2 text-sm">حصلت مشكلة مؤقتة. جرّب تاني، ولو استمرت افتح تذكرة دعم.</p>
      <div className="mt-5 flex items-center justify-center gap-3">
        <button type="button" className="btn-gold text-sm" onClick={reset}>
          حاول تاني / Retry
        </button>
        <Link href="/support" className="btn-outline text-sm">
          الدعم / Support
        </Link>
      </div>
    </div>
  );
}
