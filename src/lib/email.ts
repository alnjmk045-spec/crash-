/**
 * Outbound email.
 *
 * The platform has no SMTP server of its own, so delivery goes through an HTTP
 * transactional provider. Two are supported out of the box and either one can
 * be enabled with a single environment variable:
 *
 *   RESEND_API_KEY   → https://resend.com   (3,000 emails/month free)
 *   BREVO_API_KEY    → https://brevo.com    (300 emails/day free)
 *
 * `EMAIL_FROM` overrides the sender. Until a provider is configured every send
 * returns `{ delivered: false }` and the caller falls back to Telegram or an
 * in-app notification — nothing throws, so password recovery never breaks.
 */

export type EmailResult = { delivered: boolean; provider: 'resend' | 'brevo' | null; error?: string };

const DEFAULT_FROM = 'FORTRESS <onboarding@resend.dev>';

function from(): string {
  return process.env.EMAIL_FROM?.trim() || DEFAULT_FROM;
}

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim() || process.env.BREVO_API_KEY?.trim());
}

/**
 * Whether verification mail can actually reach a member, which is not the same
 * question as "is a provider key set".
 *
 * With a Resend key but no verified sending domain, the sender falls back to
 * onboarding@resend.dev, and Resend only delivers that address to the account
 * owner's own inbox. Every member's verification email then fails, so the invite
 * payout (which lands on verification) pays nothing while the invite page keeps
 * printing an amount.
 *
 * The flag is set only once a sending domain is verified and EMAIL_FROM points
 * at it. Until then the invite surfaces say the reward comes after the email is
 * confirmed and print no number, because a number they cannot pay is a promise
 * the product breaks.
 */
export function verificationMailReachable(): boolean {
  return emailConfigured() && process.env.EMAIL_CAN_REACH_MEMBERS?.trim() === 'true';
}

async function sendViaResend(to: string, subject: string, html: string, text: string): Promise<EmailResult> {
  const key = process.env.RESEND_API_KEY!.trim();
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: from(), to: [to], subject, html, text })
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    return { delivered: false, provider: 'resend', error: `resend ${res.status}: ${body.slice(0, 200)}` };
  }
  return { delivered: true, provider: 'resend' };
}

async function sendViaBrevo(to: string, subject: string, html: string, text: string): Promise<EmailResult> {
  const key = process.env.BREVO_API_KEY!.trim();
  const match = from().match(/^(.*)<(.+)>$/);
  const senderName = (match?.[1] || 'FORTRESS').trim().replace(/^"|"$/g, '');
  const senderEmail = (match?.[2] || 'no-reply@fortress.app').trim();

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: to }],
      subject,
      htmlContent: html,
      textContent: text
    })
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    return { delivered: false, provider: 'brevo', error: `brevo ${res.status}: ${body.slice(0, 200)}` };
  }
  return { delivered: true, provider: 'brevo' };
}

export async function sendEmail(to: string, subject: string, html: string, text: string): Promise<EmailResult> {
  if (!to || !to.includes('@')) return { delivered: false, provider: null, error: 'invalid recipient' };
  try {
    if (process.env.RESEND_API_KEY?.trim()) return await sendViaResend(to, subject, html, text);
    if (process.env.BREVO_API_KEY?.trim()) return await sendViaBrevo(to, subject, html, text);
    return { delivered: false, provider: null, error: 'no email provider configured' };
  } catch (e) {
    return { delivered: false, provider: null, error: e instanceof Error ? e.message : 'send failed' };
  }
}

/* ----------------------------- templates ----------------------------- */

/** Shared dark/gold shell so every transactional email matches the brand. */
function esc(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function shell(title: string, bodyHtml: string, englishLine = ''): string {
  return `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0b0b0f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Tahoma,Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0b0b0f;padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#14141c;border:1px solid rgba(212,175,55,.25);border-radius:20px;overflow:hidden">
        <tr><td style="padding:26px 28px 8px;text-align:center">
          <div style="font-size:22px;font-weight:800;letter-spacing:.12em;color:#f4d47c">FORTRESS</div>
          <div style="font-size:10px;letter-spacing:.3em;color:#8a8a99;margin-top:4px">V 3 . 0</div>
        </td></tr>
        <tr><td style="padding:8px 28px 4px">
          <h1 style="margin:0;font-size:19px;color:#ffffff;text-align:center">${title}</h1>
        </td></tr>
        <tr><td style="padding:12px 28px 26px;color:#c9c9d4;font-size:14px;line-height:1.9">${bodyHtml}</td></tr>
        ${englishLine ? `<tr><td dir="ltr" style="padding:0 28px 16px;color:#9a9aa8;font-size:12px;line-height:1.7;text-align:center">${englishLine}</td></tr>` : ''}
        <tr><td style="padding:0 28px 24px">
          <p style="margin:0;font-size:11px;color:#6f6f7d;text-align:center;line-height:1.8">
            هذه رسالة آلية من منصة FORTRESS — لا ترد عليها.<br>
            إن لم تكن أنت من طلب هذا الإجراء فتجاهل الرسالة بأمان.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

export function resetPasswordEmail(opts: { username: string; link: string; minutes: number }) {
  const username = esc(opts.username); const { link, minutes } = opts;
  const html = shell(
    'استعادة كلمة المرور',
    `<p style="margin:0 0 14px">مرحبًا <strong style="color:#f4d47c">@${username}</strong>،</p>
     <p style="margin:0 0 18px">وصلنا طلب لإعادة تعيين كلمة مرور حسابك على FORTRESS. اضغط الزر التالي لاختيار كلمة مرور جديدة:</p>
     <p style="margin:0 0 20px;text-align:center">
       <a href="${link}" style="display:inline-block;background:linear-gradient(135deg,#f4d47c,#c9a227);color:#1a1408;font-weight:800;text-decoration:none;padding:14px 30px;border-radius:14px;font-size:14px">تعيين كلمة مرور جديدة</a>
     </p>
     <p style="margin:0 0 10px;font-size:12px;color:#9a9aa8">الرابط صالح لمدة ${minutes} دقيقة ويُستخدم مرة واحدة فقط.</p>
     <p style="margin:0;font-size:11px;color:#6f6f7d;word-break:break-all">${link}</p>`,
    `Reset your FORTRESS password. This link is valid for ${minutes} minutes and works once.`
  );
  const text = [
    `@${username}`,
    'طلب إعادة تعيين كلمة المرور على FORTRESS.',
    `الرابط صالح ${minutes} دقيقة: ${link}`,
    'إن لم تطلب ذلك فتجاهل الرسالة.'
  ].join('\n');
  return { html, text };
}

export function welcomeEmail(opts: { username: string; link: string }) {
  const username = esc(opts.username); const { link } = opts;
  const html = shell(
    'أهلًا بك في FORTRESS',
    `<p style="margin:0 0 14px">أهلًا <strong style="color:#f4d47c">@${username}</strong> 👋</p>
     <p style="margin:0 0 18px">حسابك جاهز. ابدأ بمشاهدة الشورتس، جرّب الألعاب، واجمع النقاط.</p>
     <p style="margin:0;text-align:center">
       <a href="${link}" style="display:inline-block;background:linear-gradient(135deg,#f4d47c,#c9a227);color:#1a1408;font-weight:800;text-decoration:none;padding:14px 30px;border-radius:14px;font-size:14px">افتح المنصة</a>
     </p>`
  );
  const text = `أهلًا @${username} — حسابك على FORTRESS جاهز: ${link}`;
  return { html, text };
}

export function verifyEmailMail(opts: { username: string; link: string; hours: number }) {
  const username = esc(opts.username); const { link, hours } = opts;
  const html = shell(
    'تأكيد البريد الإلكتروني',
    `<p style="margin:0 0 14px">مرحبًا <strong style="color:#f4d47c">@${username}</strong>،</p>
     <p style="margin:0 0 18px">اضغط الزر لتأكيد بريدك الإلكتروني على FORTRESS:</p>
     <p style="margin:0 0 20px;text-align:center">
       <a href="${link}" style="display:inline-block;background:linear-gradient(135deg,#f4d47c,#c9a227);color:#1a1408;font-weight:800;text-decoration:none;padding:14px 30px;border-radius:14px;font-size:14px">تأكيد البريد</a>
     </p>
     <p style="margin:0 0 10px;font-size:12px;color:#9a9aa8">الرابط صالح ${hours} ساعة ويُستخدم مرة واحدة.</p>
     <p style="margin:0;font-size:11px;color:#6f6f7d;word-break:break-all">${link}</p>`,
    `Confirm your email for FORTRESS. This link is valid for ${hours} hours and works once.`
  );
  const text = `@${username} — لتأكيد بريدك على FORTRESS (صالح ${hours} ساعة): ${link}`;
  return { html, text };
}
