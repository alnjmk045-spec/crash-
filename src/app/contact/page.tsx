import type { Metadata } from 'next';
import Link from 'next/link';
import { getSettings } from '@/lib/settings';

export const metadata: Metadata = {
  title: 'اتصل بنا · Contact',
  description:
    'طرق التواصل مع فريق FORTRESS: البريد الإلكتروني، تذاكر الدعم الفني، والاستفسارات المتعلقة بالخصوصية والإعلانات.'
};

export const dynamic = 'force-dynamic';

export default async function ContactPage() {
  const settings = await getSettings().catch(() => null);
  // No invented address. A placeholder in a mailto link loses the member's mail
  // silently, so an empty setting shows the ticket route instead.
  const email = (settings?.supportEmail ?? '').trim();

  return (
    <div className="container-fx py-10">
      <article className="panel mx-auto max-w-3xl p-6 sm:p-10">
        <span className="chip-gold">تواصل</span>
        <h1 className="heading mt-4">اتصل بنا</h1>
        <p className="mt-3 text-sm leading-8 text-white/70">
          يسعدنا أن نسمع منك. سواء كان لديك سؤال عن حسابك، أو ملاحظة على المحتوى، أو استفسار
          يتعلق بالخصوصية أو الإعلانات، اختر الطريقة الأنسب لك أدناه وسنعود إليك في أقرب وقت.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {email ? (
            <div className="panel-gold p-5">
              <h2 className="text-base font-bold text-white">البريد الإلكتروني</h2>
              <p className="mt-2 text-sm leading-7 text-white/60">
                للاستفسارات العامة والخصوصية وحقوق البيانات:
              </p>
              <a
                className="mt-2 inline-block break-all text-sm font-semibold text-gold-300 underline decoration-gold-500/40"
                href={`mailto:${email}`}
              >
                {email}
              </a>
            </div>
          ) : (
            <div className="panel-gold p-5">
              <h2 className="text-base font-bold text-white">البريد الإلكتروني</h2>
              <p className="mt-2 text-sm leading-7 text-white/60">
                بريد الدعم بيتحدد من إعدادات المنصة. لحد ما يتحدد، افتح تذكرة من داخل المنصة ووصلنا
                رسالتك.
              </p>
            </div>
          )}

          <div className="panel p-5">
            <h2 className="text-base font-bold text-white">تذكرة دعم فني</h2>
            <p className="mt-2 text-sm leading-7 text-white/60">
              لمشاكل الحساب أو المحتوى أو الإعلانات، افتح تذكرة من داخل المنصة لمتابعة الرد
              خطوة بخطوة.
            </p>
            <Link className="btn-ghost mt-3" href="/support">
              فتح تذكرة
            </Link>
          </div>

          <div className="panel p-5">
            <h2 className="text-base font-bold text-white">الإبلاغ عن محتوى</h2>
            <p className="mt-2 text-sm leading-7 text-white/60">
              إذا صادفت محتوى مخالفًا لشروط الاستخدام، استخدم زر الإبلاغ على المحتوى نفسه أو
              راسلنا بالبريد مع الرابط.
            </p>
            <Link className="btn-ghost mt-3" href="/terms">
              شروط الاستخدام
            </Link>
          </div>

          <div className="panel p-5">
            <h2 className="text-base font-bold text-white">الخصوصية والإعلانات</h2>
            <p className="mt-2 text-sm leading-7 text-white/60">
              لمعرفة كيف نستخدم ملفات تعريف الارتباط وكيف يمكنك إلغاء تخصيص الإعلانات.
            </p>
            <Link className="btn-ghost mt-3" href="/privacy">
              سياسة الخصوصية
            </Link>
          </div>
        </div>

        <div className="mt-8 space-y-3 text-sm leading-8 text-white/60">
          <h2 className="text-lg font-bold text-white">أوقات الاستجابة</h2>
          <p>
            نرد على البريد الإلكتروني عادةً خلال يومين عمل، وعلى تذاكر الدعم خلال 24 ساعة في
            أيام العمل. تُعالج طلبات حذف البيانات أو الوصول إليها خلال مدة لا تتجاوز 30 يومًا.
          </p>
          <p>
            للاستفسارات المتعلقة بالإعلانات على المنصة (المعلنون)، يُرجى ذكر كلمة «إعلانات» في
            عنوان الرسالة مع وصف مختصر للحملة والميزانية المستهدفة.
          </p>
        </div>

        <hr className="mt-8 border-white/10" />

        <div dir="ltr" className="mt-6 text-left text-sm leading-8 text-white/60">
          <h2 className="text-lg font-bold text-white">Contact (English)</h2>
          <p>
            For general questions, privacy requests, or data rights, email us at{' '}
            <a className="text-gold-300 underline decoration-gold-500/40" href={`mailto:${email}`}>
              {email}
            </a>
            . For account, content, or advertising issues, open a support ticket from inside the
            platform. We usually reply to email within two business days and to tickets within 24
            hours on business days. Data access or deletion requests are handled within 30 days.
            Advertisers should include the word &quot;Ads&quot; in the subject line with a short
            brief and target budget.
          </p>
        </div>
      </article>
    </div>
  );
}
