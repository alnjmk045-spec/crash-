import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import type { Lang } from '@/lib/i18n';

export const metadata: Metadata = {
  title: 'حقوق النشر · Copyright',
  description: 'إشعار حقوق النشر والملكية الفكرية لمنصة FORTRESS V4.0.'
};

const YEAR = new Date().getFullYear();

export default function CopyrightPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';

  const sections = ar
    ? [
        {
          t: 'ملكية المنصة',
          b: `منصة FORTRESS V4.0 — بما تشمله من اسم تجاري، وشعار، وهوية بصرية، وتصميم واجهات، وكود مصدري، وقواعد بيانات، ونصوص، ورسومات — مملوكة بالكامل لمالك المنصة. جميع الحقوق محفوظة © ${YEAR}.`
        },
        {
          t: 'ما يُمنع',
          b: 'يُمنع نسخ أو إعادة إنتاج أو توزيع أو تعديل أو بيع أي جزء من المنصة أو كودها أو تصميمها دون إذن كتابي مسبق. يُمنع كذلك استخدام العلامة التجارية «FORTRESS» أو الشعار في أي منتج أو خدمة أخرى.'
        },
        {
          t: 'محتوى المستخدمين',
          b: 'المستخدمون يحتفظون بملكية المحتوى الذي يرفعونه (فيديوهات، صور، تعليقات). برفع المحتوى، يمنح المستخدم المنصة ترخيصًا غير حصري لعرضه وتوزيعه داخل المنصة فقط. المستخدم مسؤول بالكامل عن ملكية وحقوق أي محتوى يرفعه.'
        },
        {
          t: 'البرمجيات مفتوحة المصدر',
          b: 'تعتمد المنصة على مكتبات مفتوحة المصدر (مثل Next.js وReact وPrisma) تخضع لتراخيصها الخاصة. إشعارات تلك التراخيص محفوظة لأصحابها ولا يغيّر هذا الإشعار منها شيئًا.'
        },
        {
          t: 'الإبلاغ عن انتهاك',
          b: 'إذا كنت تعتقد أن محتوى على المنصة ينتهك حقوقك، تواصل معنا عبر صفحة الدعم مع تفاصيل الملكية ورابط المحتوى، وسنتعامل مع البلاغ خلال مدة معقولة.'
        },
        {
          t: 'إخلاء المسؤولية',
          b: 'المنصة تُقدَّم «كما هي». النقاط مكافآت داخلية، والتحويل منها إلى أرباح بيتم من المحفظة وفق شروطه وبيخضع للمراجعة. الألعاب الترفيهية افتراضية وغير قابلة للتحويل. أي محتوى كازينو حقيقي يتطلب تحققًا من العمر والهوية والموقع، وتفعيل وضع التشغيل من بيئة الإنتاج.'
        }
      ]
    : [
        {
          t: 'Platform ownership',
          b: `FORTRESS V4.0 — including its trade name, logo, visual identity, interface design, source code, databases, copy and artwork — is wholly owned by the platform owner. All rights reserved © ${YEAR}.`
        },
        {
          t: 'Prohibited',
          b: 'Copying, reproducing, distributing, modifying or selling any part of the platform, its code or its design without prior written permission is prohibited. Use of the FORTRESS name or logo in any other product or service is also prohibited.'
        },
        {
          t: 'User content',
          b: 'Users retain ownership of the content they upload (videos, images, comments). By uploading, users grant the platform a non-exclusive licence to display and distribute that content within the platform only. Users are fully responsible for the rights to any content they upload.'
        },
        {
          t: 'Open-source software',
          b: 'The platform relies on open-source libraries (such as Next.js, React and Prisma) under their own licences. Those licence notices remain with their owners and are unaffected by this notice.'
        },
        {
          t: 'Reporting infringement',
          b: 'If you believe content on the platform infringes your rights, contact us through the support page with ownership details and the content link, and we will handle the report within a reasonable time.'
        },
        {
          t: 'Disclaimer',
          b: 'The platform is provided "as is". Points are in-app rewards; converting them to earnings happens in the wallet under its terms and is reviewed. Play games are virtual and non-convertible. Any real-money casino content requires age, identity and location verification, plus live mode enabled from the environment.'
        }
      ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className="luxe relative overflow-hidden p-6 sm:p-9">
        <div className="spotlight pointer-events-none absolute inset-x-0 top-0 h-40" />
        <div className="relative">
          <span className="eyebrow">© {YEAR} FORTRESS</span>
          <h1 className="display-lg mt-3">
            {ar ? 'حقوق النشر' : 'Copyright'} <span className="gold-text">{ar ? 'والملكية' : '& ownership'}</span>
          </h1>
          <p className="lede mt-3">
            {ar
              ? 'كل ما تراه في فورتريس — الاسم، الشعار، التصميم، والكود — محمي بحقوق النشر.'
              : 'Everything you see in FORTRESS — name, logo, design and code — is protected by copyright.'}
          </p>
        </div>
      </section>

      <div className="space-y-3">
        {sections.map((s) => (
          <section key={s.t} className="luxe-flat p-5">
            <h2 className="font-display text-base font-bold text-gold-200">{s.t}</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-white/60">{s.b}</p>
          </section>
        ))}
      </div>

      <section className="luxe-flat p-5 text-center">
        <p className="text-sm font-semibold text-white/80">
          © {YEAR} FORTRESS — {ar ? 'جميع الحقوق محفوظة.' : 'All rights reserved.'}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Link href="/terms" className="btn-outline text-xs">
            {ar ? 'الشروط والأحكام' : 'Terms'}
          </Link>
          <Link href="/privacy" className="btn-outline text-xs">
            {ar ? 'سياسة الخصوصية' : 'Privacy'}
          </Link>
          <Link href="/support" className="btn-luxe text-xs">
            {ar ? 'الإبلاغ عن انتهاك' : 'Report infringement'}
          </Link>
        </div>
      </section>
    </div>
  );
}
