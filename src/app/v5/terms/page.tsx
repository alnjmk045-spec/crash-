import { cookies } from 'next/headers';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default function V5Terms() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';

  const sections = ar
    ? [
        { t: 'الحساب', d: 'حساب واحد لكل شخص. متعملش حسابات زيادة عشان تاخد مكافآت مكررة. الحسابات اللي بتعمل كده بتتقفل.' },
        { t: 'النقاط', d: 'النقاط اللي بتكسبها من المهام والفيديوهات والدعوات بتتسجل في سجل واضح تقدر تشوفه في صفحة رصيدك. لو شايف رقم غلط، راسلنا.' },
        { t: 'النقاط الترفيهية', d: 'بتلعب بيها بس. ملهاش قيمة نقدية، ومبتتباعش، ومبتتحولش لفلوس ولا لنقاط تانية. التعبئة المجانية اليومية بتتجدد لوحدها.' },
        { t: 'الألعاب', d: 'كل جولة بتتحسب على السيرفر. نتيجة اللعبة عشوائية ومفيش طريقة تضمن مكسب. أي محاولة للعب بأساليب آلية أو تعديل الطلبات بتوقف الحساب.' },
        { t: 'الفلوس', d: 'الشحن والسحب متوقفين حاليًا. مفيش أي مسار بيحوّل النقاط لفلوس على المنصة دلوقتي، ولو اتفتح مسار زي ده هيتم الإعلان عنه هنا الأول.' },
        { t: 'السن', d: 'لازم تكون 18 سنة أو أكثر.' },
        { t: 'التغييرات', d: 'لو الشروط اتغيرت، التغيير هيظهر في الصفحة دي قبل ما يسري.' }
      ]
    : [
        { t: 'Your account', d: 'One account per person. Do not open extra accounts for repeated bonuses; accounts that do are closed.' },
        { t: 'Points', d: 'Points earned from tasks, videos and invites are recorded in a history you can read on your balance page. If a number looks wrong, tell us.' },
        { t: 'Play points', d: 'For playing only. No cash value, not for sale, and never converted into money or into points. The free daily refill renews on its own.' },
        { t: 'The games', d: 'Every round settles on the server. Outcomes are random and no result is guaranteed. Automated play or tampering with requests closes the account.' },
        { t: 'Money', d: 'Top up and cash out are paused for now. No path on this platform converts points into money today, and if one opens it is announced here first.' },
        { t: 'Age', d: 'You must be 18 or older.' },
        { t: 'Changes', d: 'If these terms change, the change appears on this page before it applies.' }
      ];

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-xl font-black">{ar ? 'الشروط' : 'Terms'}</h1>
        <p className="mt-1 text-[11px] text-white/45">{ar ? 'باختصار وبالعربي، من غير كلام قانوني.' : 'Short and plain, no legal padding.'}</p>
      </header>

      <ul className="space-y-3">
        {sections.map((s) => (
          <li key={s.t} className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
            <p className="text-sm font-bold text-white/85">{s.t}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/50">{s.d}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
