import { cookies } from 'next/headers';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'الشروط والأحكام · Terms of Service',
  description:
    'شروط استخدام منصة FORTRESS: قواعد المحتوى، الحسابات، النقاط والمكافآت، حدود المسؤولية، وإنهاء الخدمة.'
};

const updated = '2026-12-08';

export default function TermsPage() {
  // The English copy is for the English site: an Arabic reader should not
  // meet an English section in the middle of an Arabic legal page.
  const ar = cookies().get('fortress_lang')?.value !== 'en';
  return (
    <div className="container-fx py-10">
      <article className="panel mx-auto max-w-3xl p-6 sm:p-10">
        <span className="chip-gold">وثيقة قانونية</span>
        <h1 className="heading mt-4">الشروط والأحكام</h1>
        <p className="mt-2 text-xs text-white/40">آخر تحديث: {updated}</p>

        <div className="mt-8 space-y-6 text-sm leading-8 text-white/70">
          <section>
            <h2 className="text-lg font-bold text-white">1. القبول</h2>
            <p>
              باستخدامك منصة FORTRESS أو إنشاء حساب عليها فإنك توافق على هذه الشروط وعلى سياسة
              الخصوصية. إن لم توافق على أي بند منها، يُرجى عدم استخدام المنصة.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">2. الأهلية</h2>
            <p>
              يجب أن يكون عمرك 18 عامًا على الأقل لإنشاء حساب. التسجيل غير مسموح لمن هم تحت هذا
              السن، وأي حساب يثبت أنه لشخص تحت 18 عامًا يُغلق.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">3. حسابك ومسؤوليتك</h2>
            <p>
              أنت مسؤول عن الحفاظ على سرية بيانات الدخول وعن كل نشاط يجري عبر حسابك. لا يجوز
              إنشاء أكثر من حساب بهدف التلاعب بالنقاط أو التصويت أو الإعجابات، ولا استخدام
              أدوات آلية أو برامج نصية للتفاعل مع المنصة. نحتفظ بالحق في تعليق أو إغلاق أي
              حساب يخالف هذه القواعد.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">4. المحتوى الذي تنشره</h2>
            <p>
              تحتفظ بملكية المحتوى الذي تنشره، وتمنحنا ترخيصًا غير حصري وعالمي ومجانيًا
              لاستخدامه وعرضه وتوزيعه داخل المنصة بهدف تقديم الخدمة. أنت وحدك المسؤول عن
              التأكد من أن محتواك لا يخالف حقوق الغير.
            </p>
            <p>يُحظر نشر أو مشاركة أي مما يلي:</p>
            <ul className="list-disc space-y-1 ps-6">
              <li>محتوى مسيء أو تحريضي أو ينطوي على خطاب كراهية أو تهديد.</li>
              <li>محتوى جنسي صريح أو أي محتوى يخصّ الأطفال بشكل غير لائق.</li>
              <li>محتوى ينتهك حقوق النشر أو العلامات التجارية أو الخصوصية.</li>
              <li>برمجيات خبيثة أو روابط تصيّد أو محاولات اختراق.</li>
              <li>محتوى يروّج للعنف أو للأنشطة غير القانونية.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">5. الألعاب والنقاط والمكافآت</h2>
            <p>
              الألعاب والنقاط داخل المنصة هي ميزات ترفيهية تُمنح مجانًا ولا تُشترى بمال حقيقي،
              ولا تُعدّ نقودًا إلكترونية أو أداة دفع. النقاط ليس لها قيمة نقدية مضمونة، ولا
              يجوز بيعها أو تداولها خارج المنصة. أي مكافآت أو تحويلات مستقبلية تخضع لشروط
              منفصلة وللمراجعة والتحقق، وقد نلغي أي نقاط أو مكافآت تم الحصول عليها بطرق
              احتيالية أو آلية.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">6. الإعلانات</h2>
            <p>
              تعرض المنصة إعلانات من شبكات خارجية ومن إعلانات المعلنين على المنصة. لا نتحكّم في
              محتوى الإعلانات الخارجية ولا نتحمّل مسؤولية المنتجات أو الخدمات المعروضة فيها،
              وأي تعامل مع المعلن يتم على مسؤوليتك.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">7. الملكية الفكرية للمنصة</h2>
            <p>
              جميع عناصر المنصة من تصميم وشعارات وبرمجيات ونصوص — باستثناء محتوى المستخدمين —
              مملوكة لنا أو مرخّصة لنا، ولا يجوز نسخها أو إعادة استخدامها دون إذن كتابي مسبق.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">8. إنهاء الخدمة</h2>
            <p>
              يمكنك حذف حسابك في أي وقت. ويحق لنا تعليق أو إيقاف وصولك إلى المنصة إذا خالفت
              هذه الشروط أو إذا اقتضى ذلك حماية المستخدمين أو الامتثال للقانون، دون أن يترتب
              على ذلك أي التزام بتعويض.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">9. حدود المسؤولية</h2>
            <p>
              تُقدَّم الخدمة «كما هي» و«حسب التوافر». وإلى أقصى حدّ يسمح به القانون، لا نتحمّل
              مسؤولية أي أضرار غير مباشرة أو تبعية أو خسارة بيانات أو أرباح ناتجة عن استخدام
              المنصة أو تعذّر استخدامها.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">10. التعديلات والقانون الواجب التطبيق</h2>
            <p>
              قد نعدّل هذه الشروط وننشر النسخة المحدّثة على هذه الصفحة. استمرارك في استخدام
              المنصة بعد التعديل يعني موافقتك عليه. تخضع هذه الشروط لأحكام القانون المعمول به
              في بلد إدارة المنصة، وتُسوّى النزاعات ودّيًا أولًا.
            </p>
          </section>

          {!ar && (
            <>
  <hr className="border-white/10" />

            <section dir="ltr" className="text-left">
              <h2 className="text-lg font-bold text-white">Terms of Service (English)</h2>
              <p>
                By using FORTRESS you agree to these terms and to our Privacy Policy. You must be
                at least 18 years old to create an account; an account found to belong to someone
                under 18 is closed. You are responsible for keeping your
                credentials secure and for all activity under your account; multiple accounts,
                automated scripts, or artificial engagement are prohibited. You retain ownership
                of the content you post and grant us a non-exclusive, worldwide, royalty-free
                licence to host and display it within the platform. Abusive, hateful, sexually
                explicit, infringing, malicious, or unlawful content is not permitted. In-platform
                games, points, and rewards are free entertainment features with no guaranteed cash
                value and may be revoked if obtained fraudulently. Third-party advertisements are
                outside our control. The service is provided &quot;as is&quot;; to the maximum extent
                permitted by law we are not liable for indirect or consequential damages. We may
                suspend or terminate access for violations and may update these terms by posting a
                revised version on this page.
              </p>
            </section>
            </>
          )}
        </div>
      </article>
    </div>
  );
}
