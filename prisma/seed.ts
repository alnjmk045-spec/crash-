/**
 * FORTRESS V3.0 — idempotent seed script.
 * Run with: npm run db:seed
 */
import { PrismaClient, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const COST = 12;

async function hash(pw: string) {
  return bcrypt.hash(pw, COST);
}

const DEPARTMENTS: { key: string; title: string; permissions: string[] }[] = [
  { key: 'cybersecurity', title: 'أخصائي أمن سيبراني', permissions: ['audit.read', 'security.manage', 'users.read', 'settings.read'] },
  { key: 'user_management', title: 'مسؤول المستخدمين', permissions: ['users.read', 'users.write', 'reports.read'] },
  { key: 'content_review', title: 'مراجع محتوى', permissions: ['videos.read', 'videos.moderate', 'comments.moderate', 'reports.read', 'reports.resolve'] },
  { key: 'customer_support', title: 'موظف دعم', permissions: ['support.read', 'support.reply', 'users.read', 'reports.read'] },
  { key: 'ads_management', title: 'مدير إعلانات', permissions: ['ads.read', 'ads.review', 'ads.manage'] },
  { key: 'creator_management', title: 'مدير مبدعين', permissions: ['creators.read', 'creators.manage', 'videos.read'] },
  { key: 'games_management', title: 'مدير ألعاب', permissions: ['games.read', 'games.manage'] },
  { key: 'finance_review', title: 'مراجع مالي', permissions: ['earnings.read', 'earnings.review', 'payouts.review', 'creators.read', 'audit.read'] },
  { key: 'operations', title: 'مسؤول تشغيل', permissions: ['notifications.send', 'settings.read', 'support.read', 'reports.read'] }
];

async function main() {
  console.log('🌱 Seeding FORTRESS…');

  /* ---------------------------- Root admin ---------------------------- */
  const rootEmail = (process.env.ROOT_ADMIN_EMAIL || 'owner@fortress.local').toLowerCase();
  const rootPassword = process.env.ROOT_ADMIN_PASSWORD || 'FortressOwner!2026';
  const root = await prisma.user.upsert({
    where: { email: rootEmail },
    update: { isRoot: true, role: 'ROOT_ADMIN', status: 'ACTIVE', verified: true },
    create: {
      email: rootEmail,
      username: 'owner',
      passwordHash: await hash(rootPassword),
      role: 'ROOT_ADMIN',
      isRoot: true,
      emailVerified: true,
      verified: true,
      profile: { create: { displayName: 'مالك المنصة', bio: 'الحساب الجذري لإدارة FORTRESS.' } }
    }
  });
  console.log(`  ✓ root admin: ${root.email}`);

  /* ------------------------------ Staff ------------------------------ */
  for (const d of DEPARTMENTS) {
    const email = `staff.${d.key}@fortress.local`;
    const user = await prisma.user.upsert({
      where: { email },
      update: { role: 'STAFF' },
      create: {
        email,
        username: `staff_${d.key}`,
        passwordHash: await hash('FortressStaff!2026'),
        role: 'STAFF',
        emailVerified: true,
        profile: { create: { displayName: `موظف ${d.title}` } }
      }
    });
    await prisma.staffMember.upsert({
      where: { userId: user.id },
      update: { department: d.key, title: d.title, permissions: d.permissions, active: true },
      create: { userId: user.id, department: d.key, title: d.title, permissions: d.permissions }
    });
  }
  console.log(`  ✓ ${DEPARTMENTS.length} staff accounts (password: FortressStaff!2026)`);

  /* --------------------------- Demo creators --------------------------- */
  const creators = [
    { email: 'layla@fortress.local', username: 'layla', name: 'ليلى الحربي', bio: 'مبدعة محتوى سينمائي قصير 🎬', points: 320 },
    { email: 'omar@fortress.local', username: 'omar', name: 'عمر الشمري', bio: 'ألعاب وتحديات ذكاء 🎮', points: 180 },
    { email: 'sara@fortress.local', username: 'sara', name: 'سارة العتيبي', bio: 'وصفات سريعة ولحظات يومية ✨', points: 90 }
  ];
  const creatorIds: Record<string, string> = {};
  for (const c of creators) {
    const u = await prisma.user.upsert({
      where: { email: c.email },
      update: {},
      create: {
        email: c.email,
        username: c.username,
        passwordHash: await hash('FortressDemo!2026'),
        role: 'CREATOR',
        emailVerified: true,
        pointsBalance: c.points,
        profile: {
          create: {
            displayName: c.name,
            bio: c.bio,
            isCreator: true,
            creatorSince: new Date(),
            avatarUrl: `https://i.pravatar.cc/200?u=${c.username}`
          }
        }
      }
    });
    creatorIds[c.username] = u.id;
    const existing = await prisma.pointsLedger.findFirst({ where: { userId: u.id, reason: 'SIGNUP_BONUS' } });
    if (!existing) {
      await prisma.pointsLedger.create({
        data: { userId: u.id, amount: 50, reason: 'SIGNUP_BONUS', balanceAfter: 50, note: 'مكافأة ترحيبية' }
      });
    }
  }
  console.log(`  ✓ ${creators.length} demo creators (password: FortressDemo!2026)`);

  /* ------------------------------ Games ------------------------------ */
  const quizQuestions = [
    { q: 'ما عاصمة اليابان؟', options: ['طوكيو', 'سيول', 'بكين', 'بانكوك'], answer: 0 },
    { q: 'كم عدد أضلاع المثلث؟', options: ['2', '3', '4', '5'], answer: 1 },
    { q: 'ما أكبر كوكب في المجموعة الشمسية؟', options: ['الأرض', 'المريخ', 'المشتري', 'زحل'], answer: 2 },
    { q: 'من كتب رواية «مئة عام من العزلة»؟', options: ['ماركيز', 'بورخيس', 'نيرودا', 'كويلو'], answer: 0 },
    { q: 'ما ناتج ٧ × ٨؟', options: ['54', '56', '48', '64'], answer: 1 },
    { q: 'ما أطول نهر في قارة أفريقيا؟', options: ['الكونغو', 'النيجر', 'النيل', 'الزمبيزي'], answer: 2 },
    { q: 'كم عدد أيام السنة الكبيسة؟', options: ['364', '365', '366', '367'], answer: 2 },
    { q: 'ما الغاز الذي تحتاجه النباتات للبناء الضوئي؟', options: ['الأكسجين', 'ثاني أكسيد الكربون', 'النيتروجين', 'الهيدروجين'], answer: 1 },
    { q: 'من هو أول رئيس لمصر بعد ثورة ١٩٥٢؟', options: ['جمال عبد الناصر', 'محمد نجيب', 'أنور السادات', 'حسني مبارك'], answer: 1 },
    { q: 'ما وحدة قياس شدة التيار الكهربائي؟', options: ['الفولت', 'الأوم', 'الأمبير', 'الواط'], answer: 2 },
    { q: 'في أي قارة تقع دولة البرازيل؟', options: ['أمريكا الشمالية', 'أمريكا الجنوبية', 'أفريقيا', 'آسيا'], answer: 1 },
    { q: 'ما أصغر عدد أولي أكبر من ١٠؟', options: ['11', '13', '15', '17'], answer: 0 }
  ];
  const triviaQuestions = [
    { q: 'ما أطول نهر في العالم؟', options: ['النيل', 'الأمازون', 'المسيسبي', 'اليانغتسي'], answer: 0 },
    { q: 'في أي عام هبط الإنسان على القمر؟', options: ['1965', '1969', '1972', '1959'], answer: 1 },
    { q: 'ما العنصر الكيميائي رمزه O؟', options: ['الذهب', 'الفضة', 'الأكسجين', 'الحديد'], answer: 2 },
    { q: 'كم عدد قارات العالم؟', options: ['5', '6', '7', '8'], answer: 2 },
    { q: 'ما العملة الرسمية في اليابان؟', options: ['اليوان', 'الوون', 'الين', 'الروبية'], answer: 2 },
    { q: 'من اخترع المصباح الكهربائي التجاري؟', options: ['أديسون', 'تسلا', 'بيل', 'فاراداي'], answer: 0 },
    { q: 'ما أكبر محيط في العالم؟', options: ['الأطلسي', 'الهندي', 'الهادي', 'المتجمد الشمالي'], answer: 2 },
    { q: 'كم عدد عظام جسم الإنسان البالغ؟', options: ['186', '206', '226', '246'], answer: 1 },
    { q: 'ما عاصمة المملكة المغربية؟', options: ['الدار البيضاء', 'الرباط', 'مراكش', 'فاس'], answer: 1 },
    { q: 'ما الكوكب الأقرب إلى الشمس؟', options: ['الزهرة', 'عطارد', 'الأرض', 'المريخ'], answer: 1 }
  ];
  const puzzleQuestions = [
    { q: 'أكمل المتتالية: ٢، ٤، ٨، ١٦، …', options: ['20', '24', '32', '36'], answer: 2 },
    { q: 'أكمل المتتالية: ١، ١، ٢، ٣، ٥، ٨، …', options: ['11', '12', '13', '15'], answer: 2 },
    { q: 'إذا كان ٣ عمال ينجزون العمل في ٦ أيام، فكم يومًا يحتاج ٦ عمال؟', options: ['2', '3', '4', '12'], answer: 1 },
    { q: 'ساعة تتأخر دقيقتين كل ساعة. كم تتأخر في يوم كامل؟', options: ['24 دقيقة', '48 دقيقة', '36 دقيقة', '60 دقيقة'], answer: 1 },
    { q: 'أكمل: ٩، ٧، ٥، ٣، …', options: ['0', '1', '2', '4'], answer: 1 },
    { q: 'ما العدد الذي إذا ضربته في ٤ ثم أضفت ٦ كان الناتج ٣٠؟', options: ['4', '5', '6', '7'], answer: 2 },
    { q: 'قطعة قماش طولها ١٠ أمتار تُقص إلى قطع ٢ متر. كم قصّة تحتاج؟', options: ['4', '5', '6', '9'], answer: 0 },
    { q: 'أكمل المتتالية: ٢، ٦، ١٢، ٢٠، …', options: ['28', '30', '32', '36'], answer: 1 }
  ];

  const games = [
    {
      slug: 'quiz-challenge',
      titleAr: 'تحدي المعلومات',
      titleEn: 'Quiz Challenge',
      description: 'أسئلة عامة سريعة — كل إجابة صحيحة تمنحك نقاطًا.',
      type: 'QUIZ' as const,
      icon: '🧠',
      pointsReward: 20,
      config: { questions: quizQuestions, timeLimitSec: 120 }
    },
    {
      slug: 'memory-match',
      titleAr: 'لعبة الذاكرة',
      titleEn: 'Memory Match',
      description: 'اقلب البطاقات وطابق الأزواج بأقل عدد محاولات.',
      type: 'MEMORY' as const,
      icon: '🃏',
      pointsReward: 15,
      config: { pairs: 6 }
    },
    {
      slug: 'reaction-speed',
      titleAr: 'سرعة الاستجابة',
      titleEn: 'Reaction Speed',
      description: 'اضغط فور ظهور اللون الذهبي — قِس سرعة رد فعلك.',
      type: 'REACTION' as const,
      icon: '⚡',
      pointsReward: 10,
      config: { rounds: 5 }
    },
    {
      slug: 'trivia-daily',
      titleAr: 'تحدي المعرفة اليومي',
      titleEn: 'Daily Trivia',
      description: 'تحدٍّ معرفي يومي — مرة واحدة يوميًا.',
      type: 'DAILY_CHALLENGE' as const,
      icon: '📅',
      pointsReward: 25,
      config: { questions: triviaQuestions, timeLimitSec: 90 }
    },
    {
      slug: 'logic-puzzle',
      titleAr: 'ألغاز المنطق',
      titleEn: 'Logic Puzzle',
      description: 'متتاليات وألغاز حسابية تحتاج تفكير — كل إجابة صحيحة بنقاط.',
      type: 'PUZZLE' as const,
      icon: '🧩',
      pointsReward: 30,
      config: { questions: puzzleQuestions, timeLimitSec: 180 }
    },
    {
      slug: 'slots',
      titleAr: 'ماكينة الحظ',
      titleEn: 'Lucky Reels',
      description: '3 بكرات و6 رموز — حتى 60 ضعف. العب بنقاطك.',
      type: 'CASINO_SLOTS' as const,
      icon: '🎰',
      pointsReward: 0,
      config: {}
    },
    {
      slug: 'roulette',
      titleAr: 'الروليت الأوروبي',
      titleEn: 'European Roulette',
      description: '37 رقمًا ورهانات داخلية وخارجية — حتى 36 ضعف.',
      type: 'CASINO_ROULETTE' as const,
      icon: '🎡',
      pointsReward: 0,
      config: {}
    },
    {
      slug: 'dice',
      titleAr: 'النرد',
      titleEn: 'Dice',
      description: 'تحكم في نسبة الفوز والمضاعف — حتى 49.5 ضعف.',
      type: 'CASINO_DICE' as const,
      icon: '🎲',
      pointsReward: 0,
      config: {}
    },
    {
      slug: 'crash',
      titleAr: 'كراش',
      titleEn: 'Crash',
      description: 'المضاعف يطير — اسحب قبل الانفجار.',
      type: 'CASINO_CRASH' as const,
      icon: '🚀',
      pointsReward: 0,
      config: {}
    },
    {
      slug: 'plinko',
      titleAr: 'بلينكو',
      titleEn: 'Plinko',
      description: '8 / 12 / 16 صفًا — حتى 150 ضعف.',
      type: 'CASINO_PLINKO' as const,
      icon: '🔻',
      pointsReward: 0,
      config: {}
    },
    {
      slug: 'blackjack',
      titleAr: 'بلاك جاك',
      titleEn: 'Blackjack',
      description: 'اقترب من 21 بدون ما تعديها — بلاك جاك يدفع 2.5 ضعف.',
      type: 'CASINO_BLACKJACK' as const,
      icon: '🃏',
      pointsReward: 0,
      config: {}
    }

  ];

  const gameIds: Record<string, string> = {};
  for (const g of games) {
    const row = await prisma.game.upsert({
      where: { slug: g.slug },
      update: { titleAr: g.titleAr, titleEn: g.titleEn, description: g.description, config: g.config, pointsReward: g.pointsReward, active: true },
      create: {
        slug: g.slug,
        titleAr: g.titleAr,
        titleEn: g.titleEn,
        description: g.description,
        type: g.type,
        icon: g.icon,
        pointsReward: g.pointsReward,
        config: g.config
      }
    });
    gameIds[g.slug] = row.id;
  }
  console.log(`  ✓ ${games.length} games`);

  /* --------------------------- Achievements --------------------------- */
  const achievements = [
    { code: 'first_game', titleAr: 'أول خطوة', titleEn: 'First Step', description: 'أكمل أول لعبة لك.', icon: '🎯', points: 5, threshold: 1, gameId: null },
    { code: 'perfect_score', titleAr: 'علامة كاملة', titleEn: 'Perfect Score', description: 'احصل على الدرجة الكاملة في لعبة.', icon: '💯', points: 20, threshold: 100, gameId: null },
    { code: 'high_score', titleAr: 'نخبة اللاعبين', titleEn: 'High Scorer', description: 'اجمع 300 نقطة من الألعاب.', icon: '🏆', points: 15, threshold: 300, gameId: null },
    { code: 'quiz_master', titleAr: 'سيد المعلومات', titleEn: 'Quiz Master', description: 'أكمل تحدي المعلومات.', icon: '🧠', points: 10, threshold: 1, gameId: gameIds['quiz-challenge'] }
  ];
  for (const a of achievements) {
    await prisma.achievement.upsert({
      where: { code: a.code },
      update: { titleAr: a.titleAr, titleEn: a.titleEn, description: a.description, icon: a.icon, points: a.points, threshold: a.threshold, gameId: a.gameId },
      create: a
    });
  }
  console.log(`  ✓ ${achievements.length} achievements`);

  /* ------------------------------ Videos ------------------------------ */
  const sampleVideos = [
    {
      author: 'layla',
      caption: 'لحظات ذهبية من رحلة الغروب 🌅',
      hashtags: ['غروب', 'سفر', 'لحظات'],
      playbackUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
      thumbnailUrl: 'https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?w=600&q=70',
      durationSec: 15,
      viewCount: 1240,
      likeCount: 210
    },
    {
      author: 'omar',
      caption: 'تحدي سرعة الاستجابة — هل تستطيع التغلب عليّ؟ ⚡',
      hashtags: ['ألعاب', 'تحدي', 'سرعة'],
      playbackUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      thumbnailUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=600&q=70',
      durationSec: 15,
      viewCount: 860,
      likeCount: 132
    },
    {
      author: 'sara',
      caption: 'وصفة سريعة في دقيقة 🍳',
      hashtags: ['طبخ', 'وصفات', 'سريع'],
      playbackUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
      thumbnailUrl: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=600&q=70',
      durationSec: 15,
      viewCount: 640,
      likeCount: 88
    },
    {
      author: 'layla',
      caption: 'كواليس التصوير — الإضاءة الذهبية ✨',
      hashtags: ['كواليس', 'تصوير'],
      playbackUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
      thumbnailUrl: 'https://images.unsplash.com/photo-1485846234645-a62644f84728?w=600&q=70',
      durationSec: 15,
      viewCount: 420,
      likeCount: 61
    }
  ];

  for (const v of sampleVideos) {
    const exists = await prisma.video.findFirst({ where: { authorId: creatorIds[v.author], caption: v.caption } });
    if (exists) continue;
    await prisma.video.create({
      data: {
        authorId: creatorIds[v.author],
        caption: v.caption,
        hashtags: v.hashtags,
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
        provider: 'EXTERNAL',
        playbackUrl: v.playbackUrl,
        thumbnailUrl: v.thumbnailUrl,
        durationSec: v.durationSec,
        viewCount: v.viewCount,
        qualifiedViews: Math.floor(v.viewCount * 0.6),
        likeCount: v.likeCount,
        publishedAt: new Date()
      }
    });
  }
  console.log(`  ✓ ${sampleVideos.length} sample videos`);

  /* ------------------------------ Settings ------------------------------ */
  const defaults: Record<string, unknown> = {
    maintenanceMode: false,
    registrationOpen: true,
    adsEnabled: true,
    gamesEnabled: true,
    uploadsEnabled: true,
    payoutsEnabled: false,
    minPayoutCents: 5000,
    revenueSharePercent: 55,
    supportEmail: 'support@fortress.example'
  };
  for (const [key, value] of Object.entries(defaults)) {
    await prisma.setting.upsert({
      where: { key },
      update: {},
      create: { key, value: value as Prisma.InputJsonValue, updatedBy: root.id }
    });
  }
  console.log('  ✓ platform settings');

  /* ------------------------- Advertiser + campaign ------------------------- */
  const advUser = await prisma.user.upsert({
    where: { email: 'ads@aurora.example' },
    update: {},
    create: {
      email: 'ads@aurora.example',
      username: 'aurora_ads',
      passwordHash: await hash('FortressAds!2026'),
      role: 'ADVERTISER',
      emailVerified: true,
      profile: { create: { displayName: 'شركة أورورا', bio: 'حساب معلن تجريبي.' } }
    }
  });
  const advertiser = await prisma.advertiser.upsert({
    where: { userId: advUser.id },
    update: {},
    create: {
      userId: advUser.id,
      companyName: 'Aurora Media',
      contactEmail: 'ads@aurora.example',
      website: 'https://example.com',
      verified: true
    }
  });
  const existingCampaign = await prisma.campaign.findFirst({ where: { advertiserId: advertiser.id } });
  if (!existingCampaign) {
    const campaign = await prisma.campaign.create({
      data: {
        advertiserId: advertiser.id,
        ownerId: advUser.id,
        name: 'حملة إطلاق أورورا',
        objective: 'AWARENESS',
        status: 'ACTIVE',
        placements: ['FEED', 'SHORTS', 'BANNER'],
        budgetCents: 50000,
        spentCents: 0,
        cpmCents: 250,
        cpcCents: 25,
        startsAt: new Date(),
        endsAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30)
      }
    });
    await prisma.adCreative.create({
      data: {
        campaignId: campaign.id,
        type: 'IMAGE',
        headline: 'أورورا — إبداع بلا حدود',
        body: 'اكتشف مجموعتنا الجديدة من المحتوى الذهبي.',
        mediaUrl: 'https://images.unsplash.com/photo-1522199755839-a2bacb67c546?w=800&q=70',
        ctaText: 'اكتشف الآن',
        ctaUrl: 'https://example.com'
      }
    });
    console.log('  ✓ sample advertiser + campaign');
  }

  // ---- AutoPilot: default rule so the engine is live immediately ----
  const autoPilotExists = await prisma.autoPilot.findFirst({
    where: { name: 'بث الفيديوهات التلقائي' }
  });
  if (!autoPilotExists) {
    await prisma.autoPilot.create({
      data: {
        name: 'بث الفيديوهات التلقائي',
        kind: 'VIDEO',
        status: 'ACTIVE',
        minFollowers: 1000,
        includeAdmins: true,
        toChannel: true,
        toInApp: true,
        toPush: false,
        toTelegramDm: false,
        everyHours: 6,
        maxPerDay: 6,
        nextRunAt: new Date()
      }
    });
    console.log('  ✓ default AutoPilot rule');
  }

  // ---- Provider layer: demo adapter row (no third-party contract needed) ----
  await prisma.provider.upsert({
    where: { slug: 'fortress-demo' },
    update: { status: 'ACTIVE', demoOnly: true },
    create: {
      slug: 'fortress-demo',
      name: 'FORTRESS Demo Provider',
      adapter: 'fortress-demo',
      status: 'ACTIVE',
      demoOnly: true
    }
  });
  console.log('  ✓ demo provider');

  // ---- Sportsbook: demo-only fixtures ----
  const sportsCount = await prisma.sportsEvent.count();
  if (sportsCount === 0) {
    const now = Date.now();
    const fixtures = [
      { league: 'Egyptian Premier League', leagueAr: 'الدوري المصري الممتاز', homeTeam: 'Al Ahly', awayTeam: 'Zamalek', hours: 6, h: 2.1, d: 3.2, a: 3.4 },
      { league: 'UEFA Champions League', leagueAr: 'دوري أبطال أوروبا', homeTeam: 'Real Madrid', awayTeam: 'Manchester City', hours: 26, h: 2.4, d: 3.5, a: 2.9 },
      { league: 'Saudi Pro League', leagueAr: 'دوري روشن السعودي', homeTeam: 'Al Hilal', awayTeam: 'Al Nassr', hours: 30, h: 2.2, d: 3.3, a: 3.1 },
      { league: 'English Premier League', leagueAr: 'الدوري الإنجليزي', homeTeam: 'Arsenal', awayTeam: 'Liverpool', hours: 50, h: 2.5, d: 3.4, a: 2.7 },
      { league: 'La Liga', leagueAr: 'الدوري الإسباني', homeTeam: 'Barcelona', awayTeam: 'Atletico Madrid', hours: 54, h: 1.9, d: 3.6, a: 4.0 },
      { league: 'Serie A', leagueAr: 'الدوري الإيطالي', homeTeam: 'Inter', awayTeam: 'Juventus', hours: 74, h: 2.0, d: 3.2, a: 3.8 }
    ];
    for (const f of fixtures) {
      await prisma.sportsEvent.create({
        data: {
          league: f.league,
          leagueAr: f.leagueAr,
          homeTeam: f.homeTeam,
          awayTeam: f.awayTeam,
          startsAt: new Date(now + f.hours * 3600_000),
          oddsHome: f.h,
          oddsDraw: f.d,
          oddsAway: f.a
        }
      });
    }
    console.log(`  ✓ ${fixtures.length} demo sports fixtures`);
  }

  console.log('✅ Seed complete.');
  console.log(`   Root admin: ${rootEmail} / ${rootPassword}`);
  console.log('   Staff: staff.<department>@fortress.local / FortressStaff!2026');
  console.log('   Creators: layla@fortress.local, omar@fortress.local, sara@fortress.local / FortressDemo!2026');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
