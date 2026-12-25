import { cookies } from 'next/headers';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'سياسة الخصوصية · Privacy Policy',
  description:
    'سياسة الخصوصية في FORTRESS: البيانات التي نجمعها، تاريخ الميلاد وقاعدة 18+، ملفات تعريف الارتباط، الإعلانات، وحقوقك في الوصول إلى بياناتك وحذفها.'
};

const updated = '2026-12-25';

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
            <h2 className="text-lg font-bold text-white">1. مين إحنا</h2>
            <p>
              فورتريس منصة ترفيهية اجتماعية عربية وإنجليزية: فيديوهات قصيرة، ألعاب ترفيهية،
              ومجتمع. الصفحة دي بتقول إيه البيانات اللي بناخدها، وليه، وقد إيه بنحتفظ بيها،
              وإزاي تطلبها أو تطلب مسحها.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">2. مين يقدر يعمل حساب</h2>
            <p>
              المنصة لسن 18 سنة أو أكثر. عند التسجيل بنسأل عن تاريخ الميلاد، وبنطلب تأكيد صريح
              إن عمرك 18 عامًا أو أكثر. السيرفر بيرفض التسجيل لو التاريخ بيقول إن العمر أقل من
              18، والرفض بيشرح القاعدة بالعربي. مفيش حساب بيتم إنشاؤه من غير تاريخ ميلاد.
            </p>
            <p>
              بنحفظ التاريخ اللي كتبته، ووقت ما أكدت عليه، على حسابك. السبب حاجتين: إننا نطبّق
              قاعدة 18+، وإننا نقدر نرد على أي شكوى أو طلب قانوني عن سن الحساب بعد كده. إحنا مش
              بنطلب مستندات هوية ولا بنتحقق من التاريخ على ورق، اللي بنحفظه هو تصريحك أنت.
            </p>
            <p>
              الحسابات اللي اتعملت قبل القاعدة دي بتتسأل مرة واحدة عند أول دخول بعد التحديث،
              بنفس السؤال وبنفس الرفض. اللي مايكملش التاريخ بيفضل قادر يستخدم حسابه، ومفيش حساب
              بيتمسح أو بيتوقف بسبب السؤال ده، ومفيش تاريخ بيتكتب بالنيابة عن حد. ولو التاريخ
              اللي اتكتب بيقول إن العمر أقل من 18، بنشرح القاعدة ومش بنحفظ تاريخ غير صحيح.
            </p>
            <p>
              السؤال مش إثبات سن. إحنا بناخد اللي المستخدم بيقوله، ومفيش عندنا مستندات ولا فحص
              هوية. عشان كده بنتصرف على اللي يثبت: بلاغ، أو تاريخ هو نفسه كتبه. لو اتأكد إن
              الحساب لشخص تحت 18، بنقفل الحساب.
            </p>
            <p>
              حسابات الكلَب (الدخول المخصص للمجموعات) ليه تسجيل منفصل، وبيعمل نفس السؤال بنفس
              القاعدة وبيرفض اللي عمره أقل من 18، والكلام في الصفحة دي بيتطبق عليه كله.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">3. البيانات اللي بنجمعها</h2>
            <p>
              <strong className="text-white/90">بيانات بتقدمها بنفسك:</strong> اسم المستخدم،
              البريد الإلكتروني، كلمة المرور (مشفّرة بـ bcrypt ومش متخزنة كنص صريح)، الاسم
              الظاهر، الصورة، النبذة، الدولة اللي تختارها، والمحتوى اللي بتنشره من فيديوهات
              وتعليقات ورسائل دعم.
            </p>
            <p>
              <strong className="text-white/90">بيانات بتتجمع تلقائيًا:</strong> نوع المتصفح
              ونظام التشغيل، الصفحات اللي بتزورها ومدة الزيارة، معرّفات الكوكيز، وسجل الدخول.
              عنوان IP بنخزّنه مقتطع (آخر جزء بيتشال) في سجلات الدخول والجلسات، وبصمة مشفّرة منه
              في سجلات الأمان ومكافحة الاحتيال.
            </p>
            <p>
              <strong className="text-white/90">بيانات الاستخدام جوه المنصة:</strong> سجل
              النقاط، الفيديوهات اللي شوفتها أو عملت لها لايك، وجلسات الألعاب. بنستخدمها لتشغيل
              الميزات ومنع إساءة الاستخدام.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">4. الكوكيز</h2>
            <p>
              بنستخدم كوكيز ضرورية للدخول وللجلسة، وكوكيز تفضيلية لتذكّر اللغة (عربي أو
              إنجليزي). لو رفضتها من المتصفح، الدخول مش هيعمل.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">5. الإعلانات</h2>
            <p>
              لما الإعلانات تكون مفعّلة، بنعرض إعلانات من شبكات خارجية، ومنها <strong>Adsterra</strong>.
              وقد نستخدم شبكات تانية زي <strong>Google AdSense</strong> لما نفعّلها. وقتها بتستخدم
              الشبكة كوكيز تعرض بيها إعلانات مبنية على زيارتك للموقع ده أو لمواقع تانية. لو
              الإعلانات موقوفة، مفيش كود إعلاني بيتحمّل ومفيش كوكي إعلاني بيتطلب.
            </p>
            <p>
              لما نفعّل إعلانات Google، تقدر تلغي الإعلانات المخصّصة من{' '}
              <a
                className="text-gold-300 underline decoration-gold-500/40 hover:text-gold-200"
                href="https://www.google.com/settings/ads"
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                إعدادات إعلانات Google
              </a>{' '}
              أو من{' '}
              <a
                className="text-gold-300 underline decoration-gold-500/40 hover:text-gold-200"
                href="https://www.aboutads.info/choices/"
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                www.aboutads.info
              </a>
              . إحنا مش بنتحكم في كوكيز شبكات الإعلان، فتقدر تراجع سياسة كل شبكة.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">6. المشاركة مع الغير</h2>
            <p>
              مش بنبيع بياناتك. بنشاركها بس مع مزوّدي الخدمة اللي بيشغّلوا المنصة (الاستضافة،
              قاعدة البيانات، تخزين الفيديو، إرسال البريد، الإشعارات)، وبالقدر اللي خدمتهم
              محتاجاه، أو لو فيه التزام قانوني أو أمر قضائي أو حماية لحقوقنا وسلامة المستخدمين.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">7. قد إيه بنحتفظ بالبيانات</h2>
            <p>
              بيانات الحساب وتاريخ الميلاد ووقت التأكيد: طول ما الحساب موجود.
            </p>
            <p>
              لو طلبت حذف حسابك، بيبدأ عدّ 14 يوم تقدر تلغي فيهم الطلب. بعد الـ14 يوم بنشيل
              بيانات التعريف: البريد الإلكتروني، اسم المستخدم، كلمة المرور، الصورة، والنبذة،
              والحساب بيتقفل. تاريخ الميلاد بيفضل على السجل اللي بقى مجهول، لأن ده اللي بيخلينا
              نرد على شكوى إن الحساب كان لشخص تحت السن. لو عايز تاريخ الميلاد نفسه يتمسح، اطلبه
              من صفحة{' '}
              <a className="text-gold-300 underline decoration-gold-500/40" href="/contact">
                اتصل بنا
              </a>{' '}
              وهنمسحه.
            </p>
            <p>
              الحساب اللي فيه نقاط مش بيتمسح تلقائيًا، طلب الحذف بيتوقف لحد ما حد من الفريق
              يراجعه. سجلات الأمان ومكافحة الاحتيال بنحتفظ بيها للمدة اللي المراجعة بتحتاجها.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">8. الأمان</h2>
            <p>
              بنستخدم اتصال مشفّر (HTTPS)، وتشفير لكلمات المرور، وجلسات في كوكيز httpOnly،
              وحدود لعدد الطلبات، وصلاحيات داخلية. مفيش نظام آمن 100%، فاستخدم كلمة مرور قوية
              ومختلفة.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">9. خصوصية الأطفال</h2>
            <p>
              المنصة لسن 18 عامًا أو أكثر ومش موجّهة لمن هم أصغر. زي ما قلنا في البند 2، إحنا
              بناخد التاريخ اللي المستخدم بيكتبه ومش بنتحقق منه على ورق. لما يبقى فيه ما يثبت إن
              الحساب لشخص تحت 18، سواء بلاغ أو تاريخ هو نفسه كتبه، بنقفل الحساب.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">10. حقوقك وإزاي تستخدمها</h2>
            <p>
              نسخة من بياناتك: من صفحة{' '}
              <a className="text-gold-300 underline decoration-gold-500/40" href="/account/management">
                إدارة الحساب
              </a>
              . تعديل بياناتك: من صفحة{' '}
              <a className="text-gold-300 underline decoration-gold-500/40" href="/account/profile">
                الملف الشخصي
              </a>
              . حذف حسابك: من صفحة{' '}
              <a className="text-gold-300 underline decoration-gold-500/40" href="/account/delete">
                حذف الحساب
              </a>
              . مسح تاريخ الميلاد أو أي طلب تاني: من صفحة{' '}
              <a className="text-gold-300 underline decoration-gold-500/40" href="/contact">
                اتصل بنا
              </a>
              ، وبنجاوب في مدة معقولة، وأقصاها 30 يوم.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">11. التعديلات</h2>
            <p>
              بنحدّث الصفحة دي لما يبقى فيه تغيير حقيقي، وبنغيّر تاريخ «آخر تحديث» معاها. لو
              التغيير بيأثر على اللي بنحفظه، بنقوله للمستخدمين جوه المنصة.
            </p>
          </section>

          {!ar && (
            <>
              <hr className="border-white/10" />

              <section dir="ltr" className="text-left">
                <h2 className="text-lg font-bold text-white">Privacy Policy (English)</h2>
                <p>
                  FORTRESS is a bilingual social and entertainment platform: short videos,
                  entertainment games, and a community. This page says what data we take, why, how
                  long we keep it, and how you ask for it or ask us to erase it.
                </p>

                <h3 className="mt-5 font-bold text-white">Who can create an account</h3>
                <p>
                  The platform is for people aged 18 or over. Signup asks for your date of birth
                  and for an explicit confirmation that you are 18 or older. The server refuses the
                  signup when the date puts you under 18, and the refusal states the rule in
                  Arabic. No account is created without a date of birth.
                </p>
                <p>
                  We store the date you entered and the moment you confirmed it, on your account.
                  It is kept for two reasons: to apply the 18+ rule, and to be able to answer a
                  complaint or a legal request about the account&apos;s age later. We do not ask
                  for identity documents and we do not check the date against any record; what we
                  keep is your declaration.
                </p>
                <p>
                  Accounts created before this rule existed are asked once, on their first sign-in
                  after the change, with the same question and the same refusal. A member who
                  leaves the date empty can still use their account; no account is deleted or
                  suspended over this question, and no date is ever written on someone&apos;s
                  behalf. When the date entered shows the member is under 18, we explain the rule
                  and do not store a false date.
                </p>
                <p>
                  The question is not proof of age. We take what the member declares, and we hold
                  no documents and run no identity check. We act on what is established: a report,
                  or a date the member entered themselves. When an account is established to belong
                  to someone under 18, we close it.
                </p>
                <p>
                  Club accounts, the separate sign-in for private groups, have their own
                  registration. It asks the same question under the same rule and refuses anyone
                  under 18, and everything on this page applies to them too.
                </p>

                <h3 className="mt-5 font-bold text-white">What we collect</h3>
                <p>
                  Data you give us: username, email, password (hashed with bcrypt, never stored in
                  plain text), display name, avatar, bio, the country you choose, and the content
                  you post: videos, comments and support messages.
                </p>
                <p>
                  Data collected automatically: browser and device type, the pages you visit and
                  how long you stay, cookie identifiers, and your sign-in history. IP addresses are
                  stored truncated (the last part is dropped) in sign-in and session records, and
                  as a salted hash in security and anti-fraud records.
                </p>
                <p>
                  In-platform usage data: your points ledger, the videos you watched or liked, and
                  game sessions. We use it to run these features and to stop abuse.
                </p>

                <h3 className="mt-5 font-bold text-white">Cookies</h3>
                <p>
                  We use cookies that are necessary for signing in and for your session, and
                  preference cookies that remember your language (Arabic or English). If you block
                  them in your browser, signing in will not work.
                </p>

                <h3 className="mt-5 font-bold text-white">Advertising</h3>
                <p>
                  When advertising is switched on, we show ads from external networks, including{' '}
                  <strong>Adsterra</strong>, and we may use other networks such as{' '}
                  <strong>Google AdSense</strong> once we switch them on. The network then uses
                  cookies to serve ads based on your visit to this site or to other sites. When
                  advertising is switched off, no ad code loads and no advertising cookie is
                  requested. Once Google ads are switched on, you can turn off personalised
                  advertising in Google Ads Settings or at www.aboutads.info. We do not control the
                  cookies those ad networks use, so you can read each network&apos;s own policy.
                </p>

                <h3 className="mt-5 font-bold text-white">Sharing</h3>
                <p>
                  We do not sell your data. We share it only with the service providers that run
                  the platform (hosting, database, video storage, email delivery, notifications),
                  and only as far as their service needs, or where there is a legal obligation, a
                  court order, or a need to protect our rights and our users&apos; safety.
                </p>

                <h3 className="mt-5 font-bold text-white">How long we keep it</h3>
                <p>
                  Account data, the date of birth and the moment of confirmation: for as long as
                  the account exists.
                </p>
                <p>
                  If you ask us to delete your account, a 14-day window starts in which you can
                  cancel the request. After those 14 days we remove the identifying data: email,
                  username, password, avatar and bio, and the account is closed. The date of birth
                  stays on the record, which is now anonymous, because it is what lets us answer a
                  complaint that the account belonged to someone under age. If you want the date of
                  birth itself erased, ask through the Contact page and we will erase it.
                </p>
                <p>
                  An account that holds points is not deleted automatically: the request waits for
                  a member of the team to review it. Security and anti-fraud records are kept for
                  as long as the review needs them.
                </p>

                <h3 className="mt-5 font-bold text-white">Security</h3>
                <p>
                  We use an encrypted connection (HTTPS), password hashing, sessions in httpOnly
                  cookies, rate limits, and internal permission controls. No system is 100% secure,
                  so use a strong and unique password.
                </p>

                <h3 className="mt-5 font-bold text-white">Children</h3>
                <p>
                  The platform is for people aged 18 or over and is not aimed at anyone younger. As
                  the age section says, we take the date a member enters and we do not check it
                  against documents. When something establishes that an account belongs to someone
                  under 18, a report or a date they entered themselves, we close the account.
                </p>

                <h3 className="mt-5 font-bold text-white">Your rights and how to use them</h3>
                <p>
                  A copy of your data: from Account management in your account. Correcting your
                  data: from your Profile page. Deleting your account: from the Delete account
                  page. Erasing your date of birth, or any other request: from the Contact page.
                  We answer within a reasonable time, and at most 30 days.
                </p>

                <h3 className="mt-5 font-bold text-white">Changes</h3>
                <p>
                  We update this page when something real changes, and we change the &quot;last
                  updated&quot; date with it. When a change affects what we store, we tell members
                  inside the platform.
                </p>
              </section>
            </>
          )}
        </div>
      </article>
    </div>
  );
}
