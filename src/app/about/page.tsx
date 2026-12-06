import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';

export const metadata: Metadata = {
  title: 'من نحن · About',
  description:
    'تعرّف على FORTRESS: منصة عربية/إنجليزية للفيديو القصير والألعاب الترفيهية والمجتمع، ورؤيتنا وقيمنا وكيف نعمل.'
};

export default function AboutPage() {
  // The English copy is for the English site only: an Arabic reader should not
  // meet an English block in the middle of an Arabic page.
  const ar = cookies().get('fortress_lang')?.value !== 'en';
  return (
    <div className="container-fx py-10">
      <article className="panel mx-auto max-w-3xl p-6 sm:p-10">
        <span className="chip-gold">عن المنصة</span>
        <h1 className="heading mt-4">من نحن</h1>

        <div className="mt-8 space-y-6 text-sm leading-8 text-white/70">
          <p>
            <strong className="text-white">FORTRESS</strong> منصة رقمية عربية/إنجليزية تجمع
            ثلاث تجارب في مكان واحد: مقاطع فيديو قصيرة يمكن نشرها ومشاهدتها والتفاعل معها،
            وألعاب ترفيهية خفيفة تُلعب بالنقاط، ومجتمع من المستخدمين والمبدعين الذين يشاركون
            محتواهم ويبنون جمهورهم. بدأت الفكرة من سؤال بسيط: لماذا يحتاج المستخدم العربي إلى
            التنقّل بين عدة تطبيقات لمشاهدة فيديو قصير، ولعب لعبة سريعة، ومتابعة صانع محتوى
            يحبه؟ لذلك بنينا واجهة واحدة سريعة، بالعربية والإنجليزية، بتصميم داكن أنيق يعمل
            جيدًا على الهاتف قبل الحاسوب.
          </p>

          <h2 className="text-lg font-bold text-white">ما الذي نقدّمه</h2>
          <p>
            نُقدّم تغذية فيديوهات قصيرة مع بحث وإعجاب وتعليقات وحفظ ومتابعة، وملفًا شخصيًا
            يعرض إحصاءاتك ومحتواك، وأربع ألعاب ترفيهية (اختبار معلومات، ذاكرة، سرعة استجابة،
            وتحدٍّ يومي) تُدار جلساتها على الخادم لمنع التلاعب، ولوحة صدارة، ونظام نقاط
            ومكافآت شفّاف. كما نوفّر أدوات لصانعي المحتوى لعرض إحصاءاتهم، ومساحة للمعلنين
            لعرض إعلاناتهم على المنصة، ونظام دعم فني بتذاكر ومحادثة.
          </p>

          <h2 className="text-lg font-bold text-white">قيمنا</h2>
          <p>
            <strong className="text-white/90">الشفافية:</strong> نوضّح كيف تعمل النقاط وكيف
            تُحتسب المكافآت، ولا نستخدم ممارسات مضلّلة. <strong className="text-white/90">الأمان:</strong>{' '}
            نحمي الحسابات بكلمات مرور مشفّرة وجلسات آمنة وحدود لمعدّل الطلبات وكشف المحاولات
            الآلية. <strong className="text-white/90">الاحترام:</strong> لا مكان للخطاب المسيء
            أو المحتوى المنتهِك للحقوق، ولدينا أدوات إبلاغ ومراجعة. و
            <strong className="text-white/90">البساطة:</strong> تجربة سريعة وواضحة بلا تعقيد.
          </p>

          <h2 className="text-lg font-bold text-white">كيف نعمل</h2>
          <p>
            المنصة مبنية بتقنيات ويب حديثة (Next.js وTypeScript وقاعدة بيانات علائقية)،
            وتُستضاف على بنية سحابية موثوقة، ويُخزَّن الفيديو على خدمة تخزين خارجية مخصّصة
            للوسائط. نُجري اختبارات آلية على الوظائف الحسّاسة، ونراقب الأداء بانتظام لنضمن
            سرعة التحميل واستقرار الخدمة.
          </p>

          <h2 className="text-lg font-bold text-white">التواصل معنا</h2>
          <p>
            نرحّب بملاحظاتك واقتراحاتك، فهي أساس تطوير المنصة. يمكنك مراسلتنا عبر صفحة{' '}
            <Link className="text-gold-300 underline decoration-gold-500/40" href="/contact">
              اتصل بنا
            </Link>{' '}
            أو فتح تذكرة من صفحة{' '}
            <Link className="text-gold-300 underline decoration-gold-500/40" href="/support">
              الدعم
            </Link>
            . نقرأ كل رسالة ونحاول الرد خلال يومين عمل.
          </p>

          {!ar && (
            <>
              <hr className="border-white/10" />

              <div dir="ltr" className="text-left">
                <h2 className="text-lg font-bold text-white">About FORTRESS (English)</h2>
            <p>
              FORTRESS is a bilingual Arabic/English platform that combines short-form video,
              light entertainment games played with points, and a community of creators and
              viewers. We built a single fast, mobile-first interface instead of asking users to
              juggle several apps. The platform offers a video feed with search, likes, comments,
              saves and follows; a profile with stats; four server-validated games;
              a transparent points and rewards system; creator analytics; an advertising space;
              and a ticketing support system. We value transparency, security, respect, and
              simplicity, and we build with modern web technology on reliable cloud
                  infrastructure.
                </p>
              </div>
            </>
          )}
        </div>
      </article>
    </div>
  );
}
