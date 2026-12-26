import Link from 'next/link';
import { cookies } from 'next/headers';
import { V5_GAME_COUNT } from '@/lib/v5/games';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default function V5About() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';

  const facts = ar
    ? [
        { t: 'ألعاب بتفتح', d: `${V5_GAME_COUNT} لعبة، كل واحدة ليها شاشة وبتتحسب على السيرفر. مفيش لعبة معروضة ومش شغالة.` },
        { t: 'نوعين نقاط', d: 'نقاط بتكسبها من المهام والفيديوهات والدعوات، ونقاط ترفيهية بتلعب بيها. الاتنين مسميين ومكتوبين في كل صفحة.' },
        { t: 'العب بس', d: 'النقاط الترفيهية مبتتحولش لفلوس ومفيش سحب. لو خلصت، فيه تعبئة مجانية كل يوم.' },
        { t: 'من غير فلوس', d: 'الشحن متوقف حاليًا. مش بنطلب منك تدفع عشان تلعب.' },
        { t: '18 سنة أو أكثر', d: 'المنصة للبالغين. الحساب للشخص الواحد.' }
      ]
    : [
        { t: 'Games that open', d: `${V5_GAME_COUNT} games, each with a screen and settled on the server. No tile that does not work.` },
        { t: 'Two kinds of points', d: 'Points you earn from tasks, videos and invites, and play points you play with. Both are named on every screen.' },
        { t: 'Play only', d: 'Play points never turn into money and there is no cash out. If they run out, there is a free refill each day.' },
        { t: 'No money needed', d: 'Top up is paused for now. We do not ask you to pay to play.' },
        { t: '18 and over', d: 'The platform is for adults. One account per person.' }
      ];

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-xl font-black">{ar ? 'إيه المنصة دي' : 'What this is'}</h1>
        <p className="mt-1 text-[11px] leading-relaxed text-white/45">
          {ar ? 'مكان تلعب فيه بألعاب حقيقية الحساب، بنقاط ترفيهية ملهاش قيمة نقدية.' : 'A place to play real, server-settled games with play points that have no cash value.'}
        </p>
      </header>

      <ul className="space-y-3">
        {facts.map((f) => (
          <li key={f.t} className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
            <p className="text-sm font-bold text-white/85">{f.t}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/50">{f.d}</p>
          </li>
        ))}
      </ul>

      <Link href="/v5/terms" className="block rounded-xl border border-white/10 py-3 text-center text-xs font-bold text-white/70">
        {ar ? 'الشروط' : 'Terms'}
      </Link>
    </div>
  );
}
