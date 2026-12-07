import { cookies } from 'next/headers';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'إخلاء المسؤولية · Disclaimer',
  description:
    'إخلاء المسؤولية في FORTRESS: طبيعة المحتوى الترفيهي، حدود دقة المعلومات، وعدم تقديم نصائح مالية أو ضمانات نتائج.'
};

export default function DisclaimerPage() {
  // The English copy is for the English site: an Arabic reader should not
  // meet an English section in the middle of an Arabic legal page.
  const ar = cookies().get('fortress_lang')?.value !== 'en';
  return (
    <div className="container-fx py-10">
      <article className="panel mx-auto max-w-3xl p-6 sm:p-10">
        <span className="chip-gold">وثيقة قانونية</span>
        <h1 className="heading mt-4">إخلاء المسؤولية</h1>

        <div className="mt-8 space-y-6 text-sm leading-8 text-white/70">
          <section>
            <h2 className="text-lg font-bold text-white">1. طبيعة المحتوى</h2>
            <p>
              كل ما يُنشر على منصة FORTRESS من فيديوهات وتعليقات وألعاب ومحتوى مكتوب هو محتوى
              ترفيهي ومعلوماتي عام. لا يُقصد به تقديم نصيحة مالية أو استثمارية أو قانونية أو
              طبية، ولا يُعدّ بديلًا عن استشارة مختص مؤهّل.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">2. محتوى المستخدمين</h2>
            <p>
              الآراء والمواقف التي يعبّر عنها المستخدمون أو صانعو المحتوى هي آراؤهم الشخصية ولا
              تعبّر بالضرورة عن رأي المنصة. نحن لا نراجع كل محتوى مسبقًا، لكننا نستجيب للبلاغات
              ونزيل أي محتوى يخالف شروط الاستخدام.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">3. الألعاب والنقاط</h2>
            <p>
              الألعاب والنقاط على المنصة ميزات ترفيهية مجانية وليست مراهنة أو ألعاب حظّ بمال
              حقيقي، ولا تُشترى بمال. النقاط مكافآت داخلية، والتحويل منها إلى أرباح بيتم من المحفظة
              وفق شروط التحويل والصرف، وكل طلب صرف بيخضع للمراجعة والتحقق. لا نضمن أي نتيجة أو ربح،
              وأي مكافأة تُمنح تخضع لشروط منفصلة.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">4. دقة المعلومات</h2>
            <p>
              نبذل جهدًا معقولًا للتأكد من صحة المعلومات المنشورة، لكننا لا نضمن دقتها أو
              اكتمالها أو حداثتها. قد تحتوي بعض الصفحات على أخطاء أو معلومات قديمة، واستخدامك
              لها يكون على مسؤوليتك.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">5. روابط وخدمات خارجية</h2>
            <p>
              قد تحتوي المنصة على روابط لمواقع أو خدمات تابعة لأطراف ثالثة، بما في ذلك الإعلانات.
              لا نتحكّم في هذه المواقع ولا نتحمّل مسؤولية محتواها أو سياساتها أو ممارساتها،
              ومراجعة شروطها وسياسات خصوصيتها مسؤوليتك.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">6. حدود المسؤولية</h2>
            <p>
              إلى أقصى حدّ يسمح به القانون، لا تتحمّل المنصة أو فريقها أي مسؤولية عن أي خسارة
              مباشرة أو غير مباشرة أو عرضية أو تبعية، أو عن فقدان بيانات أو أرباح، تنشأ عن
              استخدام المنصة أو الاعتماد على محتواها أو تعذّر استخدامها.
            </p>
          </section>

          {!ar && (
            <>
  <hr className="border-white/10" />

            <section dir="ltr" className="text-left">
              <h2 className="text-lg font-bold text-white">Disclaimer (English)</h2>
              <p>
                All content on FORTRESS — videos, comments, games, and written material — is
                provided for entertainment and general information only. It is not financial,
                investment, legal, or medical advice and is not a substitute for consulting a
                qualified professional. Opinions expressed by users and creators are their own and
                do not necessarily reflect the views of the platform. Games and points are free
                entertainment features, not real-money gambling, and carry no guaranteed outcome or
                cash value. We make reasonable efforts to keep information accurate but do not
                warrant that it is complete or current. Third-party links and advertisements are
                outside our control. To the maximum extent permitted by law, the platform is not
                liable for any direct, indirect, incidental, or consequential loss arising from use
                of, or reliance on, the service.
              </p>
            </section>
            </>
          )}
        </div>
      </article>
    </div>
  );
}
