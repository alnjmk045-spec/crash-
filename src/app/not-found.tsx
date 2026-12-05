import Link from 'next/link';
import { ErrorState } from '@/components/v4/ErrorState';

export default function NotFound() {
  return (
    <main>
      <ErrorState
        code="404"
        title="الصفحة غير موجودة"
        description="الرابط الذي تبحث عنه غير متاح أو تم نقله. · The page you are looking for is unavailable or has moved."
        action={
          <>
            <Link href="/" className="v4-btn v4-btn--gold">
              العودة إلى الرئيسية
            </Link>
            <Link href="/support" className="v4-btn v4-btn--ghost">
              الدعم · Support
            </Link>
          </>
        }
      />
    </main>
  );
}
