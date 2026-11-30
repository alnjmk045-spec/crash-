import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { findGame } from '@/lib/games/registry';
import { SKILL_GAMES } from '@/lib/skill';
import { SkillClient } from '@/components/skill/SkillClient';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function SkillGamePage({ params }: { params: { slug: string } }) {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const game = findGame(params.slug);
  if (!game || game.mode !== 'skill' || !(SKILL_GAMES as readonly string[]).includes(game.slug)) notFound();

  const me = await getCurrentUser().catch(() => null);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link href="/casino#skill" className="text-xs text-gold-400 hover:text-gold-200">
            ← {lang === 'ar' ? 'كل الألعاب' : 'All games'}
          </Link>
          <h1 className="mt-1 heading flex items-center gap-2">
            <span aria-hidden>{game.icon}</span>
            {lang === 'ar' ? game.titleAr : game.titleEn}
          </h1>
          <p className="muted mt-1">{lang === 'ar' ? game.taglineAr : game.taglineEn}</p>
        </div>
        <span className="chip-gold shrink-0">{lang === 'ar' ? 'مهارة' : 'Skill'}</span>
      </div>

      <SkillClient
        slug={game.slug}
        titleAr={game.titleAr}
        titleEn={game.titleEn}
        rulesAr={game.rulesAr}
        rulesEn={game.rulesEn}
        tutorialAr={game.tutorialAr}
        tutorialEn={game.tutorialEn}
        lang={lang}
        signedIn={Boolean(me)}
      />

      <p className="text-center text-[11px] leading-relaxed text-white/30">
        {lang === 'ar'
          ? 'النتائج تُحسب وتُتحقق على الخادم. الحد الأقصى للمكافأة 120 نقطة لكل جولة، و12 جولة يوميًا لكل لعبة.'
          : 'Scores are computed and verified server-side. Rewards are capped at 120 points per run and 12 runs per game per day.'}
      </p>
    </div>
  );
}
