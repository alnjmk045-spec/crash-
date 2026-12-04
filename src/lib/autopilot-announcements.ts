import type { AutoPilotKind } from '@prisma/client';

/**
 * The first set of announcement rules.
 *
 * These are platform notices a person writes once and the engine repeats on a
 * calm schedule: a daily nudge, a weekly contest reminder and a poll reminder.
 * Rules of kind ANNOUNCE carry their own copy (`headline` + `message`), so
 * nothing here is invented from platform numbers.
 *
 * Copy rules this file must keep:
 *   - every claim is something the platform actually offers today
 *   - no money promises: no cash, no currency, no "guaranteed" earnings
 *   - one call to action per message, pointing at a page that exists
 */
export type AutopilotSeedRule = {
  /** Stable identity: the seeder matches on this and never creates a duplicate. */
  name: string;
  kind: AutoPilotKind;
  headline: string;
  /** Variants separated by a line containing only `---`, rotated per send. */
  message: string;
  ctaText: string;
  ctaLink: string;
  everyHours: number;
  maxPerDay: number;
  minFollowers: number;
  includeAdmins: boolean;
  activeWithinDays: number;
  toInApp: boolean;
  toChannel: boolean;
  toPush: boolean;
  toTelegramDm: boolean;
  tone: string;
  quietStart: number;
  quietEnd: number;
  /** UTC hour the first send should land on. */
  firstRunHourUtc: number;
  /** Days from today for the first send, so nothing fires before the release is live. */
  firstRunInDays: number;
};

export const ANNOUNCEMENT_RULES: AutopilotSeedRule[] = [
  {
    name: 'daily-reward-reminder',
    kind: 'ANNOUNCE',
    headline: '🎁 مكافأتك اليومية مستنياك',
    message: [
      'كل يوم بتدخل فيه على المنصة، في مكافأة مستنياك في صفحة المكافآت. استلمها قبل ما اليوم يخلص، والنقاط بتتجمع في حسابك وتستخدمها في المتجر.',
      '---',
      'لسه ما استلمتش مكافأة النهاردة؟ ادخل صفحة المكافآت واستلمها في ثانية — مكافأة جديدة كل يوم.'
    ].join('\n'),
    ctaText: 'استلم مكافأتك',
    ctaLink: '/rewards',
    everyHours: 24,
    maxPerDay: 1,
    minFollowers: 0,
    includeAdmins: true,
    activeWithinDays: 7,
    toInApp: true,
    toChannel: false,
    toPush: false,
    toTelegramDm: false,
    tone: 'calm',
    quietStart: 23,
    quietEnd: 8,
    firstRunHourUtc: 18,
    firstRunInDays: 1
  },
  {
    name: 'weekly-contest',
    kind: 'ANNOUNCE',
    headline: '🏆 مسابقة الأسبوع',
    message: [
      'مسابقة الفترة شغالة على المنصة: اللي بيجمع أعلى نقاط خلال فترة المسابقة بياخد المركز الأول، والجايزة بتتسلم من الإدارة. شوف ترتيبك من صفحة المسابقة.',
      '---',
      'النقاط في المسابقة بتتحسب من نشاطك خلال فترة المسابقة بس — فيديو، مهمة، أو تصويت، كل حاجة بتفرق. الترتيب بيتحدّث أول بأول.'
    ].join('\n'),
    ctaText: 'شوف ترتيبك',
    ctaLink: '/contest',
    everyHours: 168,
    maxPerDay: 1,
    minFollowers: 0,
    includeAdmins: true,
    activeWithinDays: 0,
    toInApp: true,
    toChannel: true,
    toPush: false,
    toTelegramDm: false,
    tone: 'energetic',
    quietStart: 23,
    quietEnd: 8,
    firstRunHourUtc: 17,
    firstRunInDays: 2
  },
  {
    name: 'poll-reminder',
    kind: 'ANNOUNCE',
    headline: '🗳️ رأيك بيفرق',
    message: [
      'في استطلاعات على المنصة بتحدد اللي جاي. صوّت مرة واحدة، وصوتك بيتحسب في النتيجة وبيضيف نقاط لحسابك.',
      '---',
      'استطلاع جديد مستني رأيك. التصويت بياخد ثانية، وكل تصويت بيتحسب مرة واحدة وبيضيف نقاط.'
    ].join('\n'),
    ctaText: 'صوّت دلوقتي',
    ctaLink: '/polls',
    everyHours: 72,
    maxPerDay: 1,
    minFollowers: 0,
    includeAdmins: true,
    activeWithinDays: 14,
    toInApp: true,
    toChannel: false,
    toPush: false,
    toTelegramDm: false,
    tone: 'calm',
    quietStart: 23,
    quietEnd: 8,
    firstRunHourUtc: 16,
    firstRunInDays: 3
  }
];

/** First scheduled run of a rule, computed in UTC. */
export function firstRunAt(
  rule: Pick<AutopilotSeedRule, 'firstRunHourUtc' | 'firstRunInDays'>,
  now: Date = new Date()
): Date {
  const at = new Date(now.getTime());
  at.setUTCDate(at.getUTCDate() + rule.firstRunInDays);
  at.setUTCHours(rule.firstRunHourUtc, 0, 0, 0);
  return at;
}
