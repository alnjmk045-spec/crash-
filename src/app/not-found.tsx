import Link from 'next/link';
import { ErrorState } from '@/components/v4/ErrorState';

export default function NotFound() {
  return (
    <main>
      <ErrorState
        code="404"
        title="الصفحة غير موجودة"
        description={
          <>
            <span className="block">الرابط الذي تبحث عنه غير متاح أو تم نقله.</span>
            <span className="mt-1 block text-[11px] text-white/35" dir="ltr">
              The page you are looking for is unavailable or has moved.
            </span>
          </>
        }
        action={
          <>
            <Link href="/" className="v4-btn v4-btn--gold">
              العودة إلى الرئيسية
            </Link>
            <Link href="/support" className="v4-btn v4-btn--ghost">
              الدعم
            </Link>
          </>
        }
      />
    </main>
  );
}
