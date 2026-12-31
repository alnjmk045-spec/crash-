import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { memberBalances, POINTS, PLAY } from '@/lib/v5/balance';
import { points } from '@/lib/format/money';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/**
 * The top-up panel, in the shape the reference puts it in: a white card under
 * the blue header, a tab pair, and one clear line per way to get points. Our
 * top-up is closed, so the card explains the free ways instead of showing a
 * payment form that does nothing.
 */
export default async function V5Earn() {
  const lang: Lang = cookies()?.get?.('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const me = await getCurrentUser().catch(() => null);
  const balances = me ? await memberBalances(me.id) : null;

  const ways = ar
    ? [
        { t: 'مكافأة الدخول اليومي', d: 'بتتضاف لوحدها أول ما تفتح كل يوم.' },
        { t: 'المهام والفيديوهات', d: 'من صفحة اكسب: مهام قصيرة ومقاطع بتديك نقاط.' },
        { t: 'الدعوات', d: 'كل صاحب بتجيبه بيلعب، بتاخد نقاط.' },
        { t: 'تعبئة يومية للنقاط الترفيهية', d: 'لو خلصت النقاط اللي بتلعب بيها، فيه تعبئة مجانية كل يوم.' }
      ]
    : [
        { t: 'Daily sign-in bonus', d: 'Added on its own the first time you open each day.' },
        { t: 'Tasks and videos', d: 'From the earn page: short tasks and clips that pay points.' },
        { t: 'Invites', d: 'Every friend you bring who plays earns you points.' },
        { t: 'A free daily play-point refill', d: 'When your play points run out, there is a free refill each day.' }
      ];

  return (
    <div className="space-y-2">
      <div className="rounded-md bg-white text-[#12305e]">
        <div className="px-3 pb-2 pt-3">
          <h1 className="font-sans text-[15px] font-black leading-tight">{ar ? 'النقاط' : 'Points'}</h1>
          <p className="mt-0.5 text-[10px] text-[#5b6b80]">
            {ar ? 'الشحن بالفلوس متوقف. كل الطرق هنا مجانية.' : 'Paid top-up is closed. Every way here is free.'}
          </p>
        </div>

        <div className="mx-3 flex overflow-hidden rounded-md border border-[#d5dfe9]">
          <span className="flex-1 bg-[#276aa5] py-1.5 text-center text-[11px] font-black text-white">
            {ar ? 'مجاني' : 'Free'}
          </span>
          <span className="flex-1 bg-[#e9eef2] py-1.5 text-center text-[11px] font-bold text-[#224f7c]">
            {ar ? 'بالفلوس' : 'Paid'}
          </span>
        </div>

        {balances ? (
          <div className="flex items-baseline justify-between px-3 py-2.5">
            <span className="text-[11px] font-bold text-[#5b6b80]">{ar ? POINTS.ar : POINTS.en}</span>
            <span className="text-[20px] font-black tabular-nums text-[#12305e]">
              {points(balances.points, lang)} <span className="text-[#7eac2f]">{POINTS.glyph}</span>
            </span>
          </div>
        ) : null}

        <ul>
          {ways.map((w) => (
            <li key={w.t} className="border-b border-[#e3e9f0] px-3 py-2 last:border-b-0">
              <p className="text-[11.5px] font-bold text-[#12305e]">{w.t}</p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-[#7a8798]">{w.d}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-md bg-white p-3 text-[#12305e]">
        <p className="text-[11px] font-bold">{ar ? 'الشحن بالفلوس' : 'Paid top-up'}</p>
        <p className="mt-1 text-[10px] leading-relaxed text-[#7a8798]">
          {ar
            ? 'متوقف حاليًا، ومش بنطلب منك تدفع عشان تلعب. النقاط الترفيهية ملهاش قيمة نقدية ومفيش سحب.'
            : 'Closed for now, and we do not ask you to pay to play. Play points have no cash value and there is no cash out.'}
        </p>
      </div>

      <Link href="/v5/play" className="block rounded-md bg-[#7eac2f] py-2.5 text-center text-[12px] font-black text-white">
        {ar ? 'روح العب' : 'Go and play'}
      </Link>
      <p className="pb-1 text-center text-[9px] text-white/35">
        {ar ? `نقاط ترفيهية للعب فقط · ${PLAY.ar} مبتتحولش لفلوس` : `Entertainment points only · ${PLAY.en} never turn into money`}
      </p>
    </div>
  );
}
