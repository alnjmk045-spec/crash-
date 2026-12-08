import { cookies } from 'next/headers';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'سياسة الخصوصية · Privacy Policy',
  description:
    'سياسة الخصوصية في FORTRESS: البيانات التي نجمعها، ملفات تعريف الارتباط، الإعلانات الخارجية، وحقوقك في الوصول إلى بياناتك وحذفها.'
};

import { LEADERBOARD_ENABLED } from '@/lib/feature-flags';

const updated = '2026-12-08';

export default function PrivacyPage() {
  // The English copy is for the English site: an Arabic reader should not
  // meet an English section in the middle of an Arabic legal page.
  const ar = cookies().get('fortress_lang')?.value !== 'en';
  return (
    <div className="container-fx py-10">
      <article className="panel mx-auto max-w-3xl p-6 sm:p-10">
        <span className="chip-gold">وثيقة قانونية</span>
        <h1 className="heading mt-4">سياسة الخصوصية</h1>
        <p className="mt-2 text-xs text-white/40">آخر تحديث: {updated}</p>

        <div className="mt-8 space-y-6 text-sm leading-8 text-white/70">
          <section>
            <h2 className="text-lg font-bold text-white">1. من نحن</h2>
            <p>
              FORTRESS («المنصة»، «نحن») منصة ترفيهية اجتماعية عربية/إنجليزية تتيح نشر مقاطع
              الفيديو القصيرة، والمشاركة في ألعاب ترفيهية، والتفاعل مع مجتمع المستخدمين. نحترم
              خصوصيتك ونلتزم بحماية بياناتك الشخصية. توضّح هذه السياسة أنواع البيانات التي
              نجمعها، وكيف نستخدمها، ومع من نشاركها، وما هي حقوقك تجاهها.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">2. البيانات التي نجمعها</h2>
            <p>
              <strong className="text-white/90">بيانات تقدّمها بنفسك:</strong> اسم المستخدم،
              البريد الإلكتروني، كلمة المرور (مُشفّرة باستخدام bcrypt ولا تُخزَّن كنص صريح)،
              الاسم المعروض، الصورة الرمزية، والمحتوى الذي تنشره من فيديوهات وتعليقات ورسائل
              دعم فني.
            </p>
            <p>
              <strong className="text-white/90">بيانات تُجمع تلقائيًا:</strong> عنوان IP
              (مُجزَّأ لأغراض الأمان ومكافحة الاحتيال)، نوع المتصفح ونظام التشغيل، الصفحات التي
              تزورها ومدّة الزيارة، ومعرّفات ملفات تعريف الارتباط. نستخدم هذه البيانات لتشغيل
              المنصة، وحماية الحسابات من الاستخدام الآلي والتلاعب، وقياس أداء الموقع.
            </p>
            <p>
              <strong className="text-white/90">بيانات الاستخدام داخل المنصة:</strong> سجل
              النقاط والمكافآت، والفيديوهات التي شاهدتها أو أعجبت بها، وسجل الجلسات الترفيهية،
              وذلك لتشغيل الميزات ومنع إساءة الاستخدام.
            </p>
            {/* Leaderboards are disabled per the owner's decision (see lib/feature-flags). */}
            {LEADERBOARD_ENABLED && (
              <p>
                <strong className="text-white/90">لوحات المتصدرين العامة:</strong> تُعرض لوحات
                المتصدرين (النقاط والدعوات وأبطال الأسبوع) باسم المستخدم فقط، دون الاسم المعروض
                أو الصورة أو الدولة. يمكنك إخفاء نفسك تمامًا من كل لوحات المتصدرين من
                «الإعدادات ← الظهور في لوحات المتصدرين».
              </p>
            )}
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">3. أساس المعالجة والغرض منها</h2>
            <p>
              نعالج بياناتك لتنفيذ العقد المبرم بيننا (تقديم الخدمة)، ولمصالحنا المشروعة في
              تأمين المنصة ومنع الاحتيال، وللامتثال للالتزامات القانونية، وبناءً على موافقتك
              عند الاشتراك في الإشعارات أو في حالات أخرى يقتضيها القانون.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">4. ملفات تعريف الارتباط (Cookies)</h2>
            <p>
              نستخدم ملفات تعريف ارتباط ضرورية لتسجيل الدخول والحفاظ على جلستك، وملفات ارتباط
              تفضيلية لتذكّر اللغة التي اخترتها (العربية أو الإنجليزية)، وملفات ارتباط تحليلية
              وإعلانية كما هو موضّح في البند التالي. يمكنك ضبط متصفحك لرفض ملفات تعريف
              الارتباط، لكن بعض أجزاء المنصة (مثل تسجيل الدخول) لن تعمل عندئذٍ.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">
              5. إعلانات الطرف الثالث
            </h2>
            <p>
              قد نعرض إعلانات من شبكات إعلانية خارجية، ومنها <strong>Google AdSense</strong> وشبكة{' '}
              <strong>Adsterra</strong>، عندما تكون الإعلانات مفعّلة على المنصة. إذا كانت الإعلانات
              موقوفة، فلا يُحمَّل أي كود إعلاني ولا يُطلب من متصفحك أي ملف تعريف ارتباط إعلاني.
              تستخدم Google — كمزوّد طرف ثالث — ملفات تعريف ارتباط لعرض إعلانات مبنية على
              زياراتك السابقة لهذا الموقع أو لمواقع أخرى على الإنترنت. ويتيح استخدام Google
              لملف تعريف الارتباط الإعلاني لها ولشركائها عرض إعلانات لمستخدميها بناءً على
              زيارتهم لموقعنا و/أو مواقع أخرى على الإنترنت.
            </p>
            <p>
              يمكنك إلغاء الاشتراك في الإعلانات المخصّصة من خلال{' '}
              <a
                className="text-gold-300 underline decoration-gold-500/40 hover:text-gold-200"
                href="https://www.google.com/settings/ads"
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                إعدادات إعلانات Google
              </a>{' '}
              أو من خلال{' '}
              <a
                className="text-gold-300 underline decoration-gold-500/40 hover:text-gold-200"
                href="https://www.aboutads.info/choices/"
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                www.aboutads.info
              </a>
              . كما يمكنك مراجعة سياسة خصوصية Google وشروطها من خلال{' '}
              <a
                className="text-gold-300 underline decoration-gold-500/40 hover:text-gold-200"
                href="https://policies.google.com/technologies/ads"
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                policies.google.com/technologies/ads
              </a>
              . لا نتحكّم في ملفات تعريف الارتباط التي تستخدمها شبكات الإعلان الخارجية، وننصحك
              بمراجعة سياسات الخصوصية الخاصة بكل شبكة.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">6. المشاركة مع الغير</h2>
            <p>
              لا نبيع بياناتك الشخصية. نشاركها فقط مع مزوّدي الخدمات الذين يساعدوننا في تشغيل
              المنصة (استضافة الموقع، وقاعدة البيانات، وتخزين الفيديو، وإرسال البريد
              الإلكتروني، والإشعارات الفورية)، وبما لا يتجاوز ما يلزم لأداء خدماتهم، وكذلك عند
              وجود التزام قانوني أو أمر قضائي أو لحماية حقوقنا وسلامة مستخدمينا.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">7. الاحتفاظ بالبيانات</h2>
            <p>
              نحتفظ ببياناتك طالما كان حسابك نشطًا، أو للمدة اللازمة لتحقيق الأغراض الموضّحة
              أعلاه أو للامتثال للقانون. عند حذف حسابك نحذف أو نُجهّل البيانات المرتبطة به، ما
              لم يكن الاحتفاظ بها مطلوبًا قانونًا (مثل سجلات مكافحة الاحتيال أو السجلات
              المالية).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">8. أمان البيانات</h2>
            <p>
              نستخدم اتصالات مشفّرة (HTTPS)، وتشفير كلمات المرور، وجلسات مخزّنة في كوكيز
              httpOnly، وحدودًا لمعدّل الطلبات، وضوابط صلاحيات داخلية. مع ذلك، لا يمكن ضمان
              أمان أي نظام بنسبة 100%، وننصحك باستخدام كلمة مرور قوية وفريدة.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">9. خصوصية الأطفال</h2>
            <p>
              المنصة غير موجّهة لمن هم دون 18 عامًا، ولا نجمع بياناتهم عن قصد. إذا اكتشفنا أن
              شخصًا دون 18 عامًا أنشأ حسابًا، سنحذف الحساب وبياناته.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">10. حقوقك</h2>
            <p>
              يحق لك طلب الاطلاع على بياناتك أو تصحيحها أو حذفها أو تقييد معالجتها أو الاعتراض
              عليها، وطلب نسخة منها بصيغة مقروءة آليًا، وسحب موافقتك على الإشعارات في أي وقت.
              لتنفيذ أي من هذه الحقوق راسلنا عبر صفحة{' '}
              <a className="text-gold-300 underline decoration-gold-500/40" href="/contact">
                اتصل بنا
              </a>{' '}
              وسنستجيب خلال مدة معقولة لا تتجاوز 30 يومًا.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">11. التعديلات على هذه السياسة</h2>
            <p>
              قد نحدّث هذه السياسة من وقت لآخر. سننشر النسخة الجديدة على هذه الصفحة مع تحديث
              تاريخ «آخر تحديث»، ويُعدّ استمرارك في استخدام المنصة بعد النشر موافقةً على النسخة
              المعدّلة.
            </p>
          </section>

          {!ar && (
            <>
  <hr className="border-white/10" />

            <section dir="ltr" className="text-left">
              <h2 className="text-lg font-bold text-white">Privacy Policy (English)</h2>
              <p>
                FORTRESS is a bilingual social and entertainment platform. We collect the account
                data you provide (username, email, hashed password, display name, avatar, and the
                content you post), technical data collected automatically (truncated IP address,
                browser and device type, pages visited, cookie identifiers), and in-platform usage
                data (points ledger, watch and like history, game sessions). We use this data to
                operate the service, secure accounts, prevent fraud and abuse, measure performance,
                and comply with law.
              </p>
              <p>
                We use strictly necessary cookies for authentication and language preference.
                When advertising is switched on, third-party vendors, including Google AdSense and
                Adsterra, use cookies to serve ads based on your prior visits to this website or
                other websites. When advertising is switched off, no ad code loads and no
                advertising cookie is set. Google&apos;s use of advertising cookies
                enables it and its partners to serve ads to you based on your visit to our site
                and/or other sites on the Internet. You may opt out of personalised advertising by
                visiting Google Ads Settings or www.aboutads.info. We do not sell personal data; we
                share it only with service providers (hosting, database, video storage, email, push
                notifications) and where legally required. You may request access, correction,
                deletion, restriction, portability, or withdraw consent at any time via our contact
                page. The platform is not intended for anyone under 18. We may update this policy
                and will post the revised version on this page.
              </p>
            </section>
            </>
          )}
        </div>
      </article>
    </div>
  );
}
