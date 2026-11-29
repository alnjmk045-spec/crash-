import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="container-fx flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="gold-text text-6xl font-black">404</p>
      <h1 className="heading mt-3 text-2xl">الصفحة غير موجودة</h1>
      <p className="muted mt-2 max-w-md text-sm">الرابط الذي تبحث عنه غير متاح أو تم نقله.</p>
      <Link href="/" className="btn btn-gold mt-6">العودة إلى الرئيسية</Link>
    </main>
  );
}
