import { prisma } from './db';
import { askModel, loadPlatformContext } from './ai';

/**
 * AUTOPILOT CONTENT — the part that writes and illustrates posts by itself.
 *
 * It runs on the same cron as the announcement rules, but it only ever creates
 * drafts: the text model writes an Arabic caption plus a short English art
 * brief, and the draft waits in the admin queue for a person to attach the
 * picture and publish it. Nothing reaches the feed until someone publishes it,
 * because a model-written post on a member-facing page is not something to
 * leave unattended on day one.
 *
 * There is deliberately no AI image generation here. The image models are
 * outside the free tier (quota limit is literally zero), and a button that
 * always fails is worse than no button, so the picture is a human step.
 *
 * Everything is switched off unless `autopilot.content.enabled` is true.
 */

export const CONTENT_ENABLED_KEY = 'autopilot.content.enabled';
export const CONTENT_CAP_KEY = 'autopilot.content.dailyCap';
export const DEFAULT_DAILY_CAP = 2;

export async function contentAutopilotEnabled(): Promise<boolean> {
  const row = await prisma.setting.findUnique({ where: { key: CONTENT_ENABLED_KEY } });
  return row?.value === true || row?.value === 'true';
}

export async function contentDailyCap(): Promise<number> {
  const row = await prisma.setting.findUnique({ where: { key: CONTENT_CAP_KEY } });
  const n = typeof row?.value === 'number' ? row.value : Number(row?.value);
  return Number.isFinite(n) && n > 0 ? Math.min(10, Math.round(n)) : DEFAULT_DAILY_CAP;
}

const TOPICS = [
  'لعبة جديدة في قسم الألعاب',
  'نصيحة سريعة لجمع نقاط أكتر من المهام اليومية',
  'أفضل فيديو النهارده على المنصة',
  'تحدي اليوم: اجمع أعلى نقاط قبل نص الليل',
  'طريقة تحويل نقاطك لمكافأة من المتجر'
];

/** Creates up to `max` illustrated drafts. Returns a short summary per draft. */
export async function runContentAutopilot(opts: { max?: number } = {}) {
  const max = Math.min(opts.max ?? (await contentDailyCap()), 5);
  const ctx = await loadPlatformContext();
  const results: Array<{ id: string; status: string; reason?: string }> = [];

  for (let i = 0; i < max; i += 1) {
    const topic = TOPICS[Math.floor(Math.random() * TOPICS.length)];

    const caption = ((
      await askModel({
        ctx,
        temperature: 0.9,
        maxTokens: 220,
        question: [
          `اكتب كابشن قصير (سطرين كتير) لمنشور على منصة فورتريس عن: ${topic}.`,
          'بالعامية المصرية، بدون إيموجي كتير، وبدون أي وعود بأرباح مالية.'
        ].join('\n')
      }).catch(() => '')) ?? ''
    ).trim();

    const prompt = ((
      await askModel({
        ctx,
        temperature: 0.9,
        maxTokens: 120,
        question: `Write a short English image prompt for a black-and-gold gaming app post about: ${topic}. Describe only the artwork, no text in the image.`
      }).catch(() => '')) ?? ''
    ).trim();

    const draft = await prisma.autopilotDraft.create({
      data: {
        caption: caption || `منشور جديد من فورتريس عن ${topic}`,
        prompt: prompt || `black and gold gaming illustration about ${topic}`,
        status: 'NEEDS_MEDIA'
      }
    });

    // The draft stays NEEDS_MEDIA on purpose: the caption and the art brief are
    // written, the picture is a human decision.
    results.push({ id: draft.id, status: 'NEEDS_MEDIA' });
  }

  return results;
}
