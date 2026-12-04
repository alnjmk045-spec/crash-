/**
 * Seeds the first autopilot announcement rules.
 *
 * Idempotent: a rule is matched by name, so running it twice creates nothing.
 * Existing rules are left untouched unless `--update` is passed, which refreshes
 * only the copy fields (headline / message / CTA) and keeps the schedule.
 *
 *   npx tsx scripts/seed-autopilot.ts           # create what is missing
 *   npx tsx scripts/seed-autopilot.ts --update  # also refresh copy
 */
import { PrismaClient } from '@prisma/client';
import { ANNOUNCEMENT_RULES, firstRunAt } from '../src/lib/autopilot-announcements';

const prisma = new PrismaClient();
const update = process.argv.includes('--update');

async function main() {
  for (const rule of ANNOUNCEMENT_RULES) {
    const { firstRunHourUtc, firstRunInDays, ...data } = rule;
    const existing = await prisma.autoPilot.findFirst({ where: { name: rule.name } });

    if (existing) {
      if (update) {
        await prisma.autoPilot.update({
          where: { id: existing.id },
          data: { headline: data.headline, message: data.message, ctaText: data.ctaText, ctaLink: data.ctaLink }
        });
        console.log(`~ ${rule.name}: copy refreshed (${existing.id})`);
      } else {
        console.log(`= ${rule.name}: already exists (${existing.id}), left untouched`);
      }
      continue;
    }

    const created = await prisma.autoPilot.create({
      data: { ...data, status: 'ACTIVE', nextRunAt: firstRunAt({ firstRunHourUtc, firstRunInDays }) }
    });
    console.log(`+ ${rule.name}: created (${created.id}), first run ${created.nextRunAt?.toISOString()}`);
  }

  const total = await prisma.autoPilot.count();
  console.log(`total autopilot rules: ${total}`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
