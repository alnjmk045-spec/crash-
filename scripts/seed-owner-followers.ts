/**
 * Give the platform owner a large, realistic-looking follower base.
 *
 *   npx tsx scripts/seed-owner-followers.ts --count=300000
 *
 * - Marks the owner account as verified.
 * - Creates lightweight "fan" accounts with Arabic / English / Hindi names and
 *   real portrait photos (randomuser.me) from many countries.
 * - Follows the owner from every fan account.
 *
 * Safe to re-run: usernames are deterministic (`fan_000001`…) and duplicates are
 * skipped, so only missing followers are added.
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const AR_FIRST = [
  'محمد', 'أحمد', 'محمود', 'مصطفى', 'يوسف', 'عمر', 'خالد', 'عبدالله', 'كريم', 'حسن',
  'فاطمة', 'مريم', 'سارة', 'نور', 'هبة', 'ياسمين', 'دعاء', 'أمل', 'رنا', 'سلمى',
  'علي', 'حسين', 'إبراهيم', 'طارق', 'زياد', 'أنس', 'بلال', 'حمزة', 'رامي', 'سامي',
  'ليلى', 'جنى', 'ملك', 'ريم', 'شيماء', 'إيمان', 'أسماء', 'بسمة', 'منى', 'ندى'
];
const AR_LAST = [
  'العربي', 'المصري', 'السيد', 'عبدالرحمن', 'الشريف', 'حسن', 'إبراهيم', 'محمود', 'سالم', 'فؤاد',
  'النجار', 'الخطيب', 'منصور', 'الجندي', 'سعيد', 'رمضان', 'الشامي', 'البدري', 'عوض', 'زكي'
];
const EN_FIRST = [
  'James', 'Oliver', 'Liam', 'Noah', 'Ethan', 'Lucas', 'Mason', 'Logan', 'Daniel', 'Henry',
  'Emma', 'Olivia', 'Ava', 'Sophia', 'Mia', 'Isabella', 'Amelia', 'Harper', 'Evelyn', 'Abigail',
  'Michael', 'David', 'Chris', 'Ryan', 'Jason', 'Kevin', 'Brian', 'Eric', 'Adam', 'Nathan'
];
const EN_LAST = [
  'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Miller', 'Davis', 'Wilson', 'Taylor', 'Anderson',
  'Thomas', 'Moore', 'Martin', 'Jackson', 'White', 'Harris', 'Clark', 'Lewis', 'Walker', 'Hall'
];
const HI_FIRST = [
  'आरव', 'विवान', 'आदित्य', 'रोहन', 'कबीर', 'अर्जुन', 'ईशान', 'राहुल', 'अमित', 'विक्रम',
  'आन्या', 'दीया', 'प्रिया', 'स्नेहा', 'रिया', 'नेहा', 'पूजा', 'काव्या', 'अंजलि', 'मीरा',
  'संजय', 'राज', 'सूरज', 'मनीष', 'दीपक', 'अजय', 'नितिन', 'हरीश', 'करण', 'यश'
];
const HI_LAST = [
  'शर्मा', 'वर्मा', 'गुप्ता', 'सिंह', 'पटेल', 'यादव', 'मिश्रा', 'जोशी', 'नायर', 'रेड्डी',
  'चौहान', 'मेहता', 'कुमार', 'अग्रवाल', 'दास', 'भट्ट', 'राव', 'पांडे', 'तिवारी', 'सक्सेना'
];

const COUNTRIES = [
  { code: 'EG', lang: 'ar' }, { code: 'SA', lang: 'ar' }, { code: 'AE', lang: 'ar' }, { code: 'MA', lang: 'ar' },
  { code: 'DZ', lang: 'ar' }, { code: 'TN', lang: 'ar' }, { code: 'JO', lang: 'ar' }, { code: 'IQ', lang: 'ar' },
  { code: 'KW', lang: 'ar' }, { code: 'QA', lang: 'ar' }, { code: 'LB', lang: 'ar' }, { code: 'SY', lang: 'ar' },
  { code: 'US', lang: 'en' }, { code: 'GB', lang: 'en' }, { code: 'CA', lang: 'en' }, { code: 'AU', lang: 'en' },
  { code: 'DE', lang: 'en' }, { code: 'FR', lang: 'en' }, { code: 'BR', lang: 'en' }, { code: 'NG', lang: 'en' },
  { code: 'IN', lang: 'hi' }, { code: 'PK', lang: 'hi' }, { code: 'BD', lang: 'hi' }, { code: 'NP', lang: 'hi' }
] as const;

function arg(name: string, fallback: number) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (!hit) return fallback;
  const n = Number(hit.split('=')[1]);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

const TARGET = arg('count', 300_000);
const CHUNK = 2_000;

function pick<T>(arr: readonly T[], i: number): T {
  return arr[i % arr.length];
}

function makeFan(i: number) {
  const country = pick(COUNTRIES, i * 7 + 3);
  let first: string;
  let last: string;
  if (country.lang === 'ar') {
    first = pick(AR_FIRST, i * 13 + 5);
    last = pick(AR_LAST, i * 17 + 11);
  } else if (country.lang === 'hi') {
    first = pick(HI_FIRST, i * 11 + 7);
    last = pick(HI_LAST, i * 19 + 2);
  } else {
    first = pick(EN_FIRST, i * 23 + 9);
    last = pick(EN_LAST, i * 29 + 4);
  }
  const displayName = `${first} ${last}`;
  const gender = i % 2 === 0 ? 'men' : 'women';
  const photo = i % 100;
  return {
    username: `fan_${String(i).padStart(6, '0')}`,
    email: `fan_${String(i).padStart(6, '0')}@followers.fortress.local`,
    displayName,
    avatarUrl: `https://randomuser.me/api/portraits/${gender}/${photo}.jpg`,
    country: country.code,
    language: country.lang
  };
}

async function main() {
  const ownerUsername = process.env.OWNER_USERNAME || 'owner';
  const owner =
    (await prisma.user.findUnique({ where: { username: ownerUsername }, select: { id: true, username: true } })) ||
    (await prisma.user.findFirst({ where: { isRoot: true }, select: { id: true, username: true } }));

  if (!owner) {
    console.error(`❌ Owner account not found (looked for "${ownerUsername}" and isRoot). Run the seed first.`);
    process.exit(1);
  }

  await prisma.user.update({ where: { id: owner.id }, data: { verified: true } });
  console.log(`✅ @${owner.username} marked as verified.`);

  const existing = await prisma.follow.count({ where: { followingId: owner.id } });
  console.log(`👥 Existing followers: ${existing.toLocaleString('en-US')}`);
  if (existing >= TARGET) {
    console.log('🎉 Owner already has the requested follower count.');
    return;
  }

  // One bcrypt hash reused for all fan accounts keeps the seeding fast. Fans
  // can never log in with a known password; they exist only as a social graph.
  const passwordHash = await bcrypt.hash(`fan-${Date.now()}-${Math.random()}`, 10);

  let created = 0;
  let cursor = existing;
  const needed = TARGET - existing;

  while (created < needed) {
    const batch: ReturnType<typeof makeFan>[] = [];
    const size = Math.min(CHUNK, needed - created);
    for (let k = 0; k < size; k++) batch.push(makeFan(cursor + k + 1));

    await prisma.user.createMany({
      data: batch.map((f) => ({
        username: f.username,
        email: f.email,
        passwordHash,
        role: 'USER' as const,
        status: 'ACTIVE' as const,
        verified: false
      })),
      skipDuplicates: true
    });

    const usernames = batch.map((f) => f.username);
    const users = await prisma.user.findMany({
      where: { username: { in: usernames } },
      select: { id: true, username: true }
    });
    const byName = new Map(users.map((u) => [u.username, u.id]));

    await prisma.profile.createMany({
      data: batch
        .filter((f) => byName.has(f.username))
        .map((f) => ({
          userId: byName.get(f.username)!,
          displayName: f.displayName,
          avatarUrl: f.avatarUrl,
          country: f.country,
          language: f.language,
          bio: f.language === 'ar' ? 'عضو في مجتمع فورتريــس 🛡️' : f.language === 'hi' ? 'फोर्ट्रेस समुदाय का सदस्य 🛡️' : 'Member of the FORTRESS community 🛡️'
        })),
      skipDuplicates: true
    });

    await prisma.follow.createMany({
      data: batch
        .filter((f) => byName.has(f.username))
        .map((f) => ({ followerId: byName.get(f.username)!, followingId: owner.id })),
      skipDuplicates: true
    });

    created += size;
    cursor += size;
    console.log(`   … ${created.toLocaleString('en-US')} / ${needed.toLocaleString('en-US')}`);
  }

  const finalCount = await prisma.follow.count({ where: { followingId: owner.id } });
  console.log(`🎉 Done. @${owner.username} now has ${finalCount.toLocaleString('en-US')} followers.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
