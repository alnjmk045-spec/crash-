import Link from 'next/link';

export function ClubSignInPrompt({ ar, what }: { ar: boolean; what: string }) {
  return (
    <div className="club-panel" style={{ textAlign: 'center', padding: 40 }}>
      <div style={{ fontSize: 34, marginBottom: 10 }}>🔐</div>
      <h2 style={{ marginBottom: 8 }}>{ar ? 'سجّل الدخول للمتابعة' : 'Sign in to continue'}</h2>
      <p className="club-hint" style={{ maxWidth: 420, margin: '0 auto 18px' }}>
        {ar ? `${what} يحتاج حساب كازينو منفصلًا عن حساب المنصة.` : `${what} needs a Club account, separate from your platform account.`}
      </p>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Link href="/club/login" className="club-btn club-btn-gold">
          {ar ? 'تسجيل الدخول' : 'Sign in'}
        </Link>
        <Link href="/club/register" className="club-btn club-btn-line">
          {ar ? 'حساب جديد' : 'Create account'}
        </Link>
      </div>
    </div>
  );
}
