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
    <div className="space-y-2">
      <div className="rounded-md bg-white p-3 text-[#12305e]">
        <h1 className="font-sans text-[15px] font-black leading-tight">{ar ? 'الشروط' : 'Terms'}</h1>
        <p className="mt-1 text-[10.5px] text-[#5b6b80]">{ar ? 'باختصار وبالعربي، من غير كلام قانوني.' : 'Short and plain, no legal padding.'}</p>
        <ul className="mt-2">
          {sections.map((sec) => (
            <li key={sec.t} className="border-b border-[#e3e9f0] py-2 last:border-b-0">
              <p className="text-[11.5px] font-bold text-[#12305e]">{sec.t}</p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-[#7a8798]">{sec.d}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
