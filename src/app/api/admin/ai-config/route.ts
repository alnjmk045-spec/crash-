import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import {
  AI_PRESETS,
  loadAiConfig,
  invalidateAiConfig,
  maskKey,
  providerModels,
  type AiProviderId
} from '@/lib/aiConfig';
import { askModel, lastAiError, loadPlatformContext } from '@/lib/ai';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const KEYS = {
  provider: 'ai.provider',
  model: 'ai.model',
  baseUrl: 'ai.baseUrl',
  apiKey: 'ai.apiKey'
} as const;

const saveSchema = z.object({
  provider: z.enum(['openai', 'groq', 'openrouter', 'deepseek', 'together', 'gemini', 'custom']),
  model: z.string().trim().max(120).optional(),
  baseUrl: z.string().trim().max(300).optional(),
  /** Omit or send an empty string to keep the stored key untouched. */
  apiKey: z.string().trim().max(400).optional(),
  clearKey: z.boolean().optional()
});

/** Current configuration, with the key masked. */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.read');

    const cfg = await loadAiConfig();

    return ok({
      provider: cfg.provider,
      model: cfg.model,
      baseUrl: cfg.baseUrl,
      label: cfg.label,
      configured: Boolean(cfg.key),
      source: cfg.source,
      keyPreview: maskKey(cfg.key),
      // The last real failure, so a broken provider is visible here instead of
      // looking like an assistant that simply chose not to answer.
      lastError: lastAiError(),
      presets: Object.entries(AI_PRESETS).map(([id, p]) => ({
        id,
        label: p.label,
        model: p.model,
        baseUrl: p.baseUrl,
        keyHint: p.keyHint
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Save provider / model / base URL / key. */
export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.write');

    const body = saveSchema.parse(await readJson(req));
    const provider = body.provider as AiProviderId;
    const preset = provider === 'custom' ? null : AI_PRESETS[provider];

    const model = (body.model || preset?.model || '').trim();
    const baseUrl = (body.baseUrl || preset?.baseUrl || '').trim().replace(/\/+$/, '');

    // A model id this key cannot use fails later and silently, so it is checked
    // against the provider's own list before it is saved. Best-effort: if the
    // list cannot be fetched, the save goes through unchanged.
    const keyForCheck = body.apiKey?.trim() || (await loadAiConfig()).key;
    if (provider === 'gemini' && model && keyForCheck) {
      const available = await providerModels('gemini', baseUrl || AI_PRESETS.gemini.baseUrl, keyForCheck);
      if (available && available.length > 0 && !available.includes(model)) {
        const sample = available.filter((m) => /flash/.test(m)).slice(0, 3);
        throw new ApiError(
          422,
          `الموديل «${model}» غير متاح للمفتاح الحالي. المتاح مثلًا: ${(sample.length ? sample : available.slice(0, 3)).join('، ')}`,
          'AI_MODEL_UNKNOWN'
        );
      }
    }

    const writes: { key: string; value: unknown }[] = [
      { key: KEYS.provider, value: provider }
    ];
    if (model) writes.push({ key: KEYS.model, value: model });
    if (baseUrl) writes.push({ key: KEYS.baseUrl, value: baseUrl });
    if (body.clearKey) writes.push({ key: KEYS.apiKey, value: '' });
    else if (body.apiKey) writes.push({ key: KEYS.apiKey, value: body.apiKey });

    await prisma.$transaction(
      writes.map((w) =>
        prisma.setting.upsert({
          where: { key: w.key },
          create: { key: w.key, value: w.value as never, updatedBy: actor.id },
          update: { value: w.value as never, updatedBy: actor.id }
        })
      )
    );

    invalidateAiConfig();

    // Never write the key itself into the audit log.
    await audit({
      actorId: actor.id,
      action: 'SETTINGS_UPDATE',
      targetType: 'ai-config',
      targetId: provider,
      metadata: {
        provider,
        model,
        baseUrl,
        keyChanged: Boolean(body.apiKey) || Boolean(body.clearKey)
      }
    });

    const cfg = await loadAiConfig();
    return ok({
      saved: true,
      provider: cfg.provider,
      model: cfg.model,
      baseUrl: cfg.baseUrl,
      label: cfg.label,
      configured: Boolean(cfg.key),
      source: cfg.source,
      keyPreview: maskKey(cfg.key)
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Live connection test — sends one tiny prompt through the real adapter. */
export async function PUT() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.write');

    invalidateAiConfig();
    const cfg = await loadAiConfig();
    if (!cfg.key) {
      return ok({
        ok: false,
        configured: false,
        error: 'لا يوجد مفتاح API محفوظ. أضف المفتاح أولًا.'
      });
    }

    const started = Date.now();
    const ctx = await loadPlatformContext();
    const reply = await askModel({
      question: 'قل كلمة واحدة فقط: جاهز',
      ctx,
      maxTokens: 24,
      temperature: 0
    });
    const ms = Date.now() - started;

    if (!reply) {
      return ok({
        ok: false,
        configured: true,
        provider: cfg.label,
        model: cfg.model,
        ms,
        error: 'فشل الاتصال بالمزود. تحقق من المفتاح أو اسم الموديل.'
      });
    }

    return ok({
      ok: true,
      configured: true,
      provider: cfg.label,
      model: cfg.model,
      ms,
      reply: reply.slice(0, 200)
    });
  } catch (e) {
    return handleError(e);
  }
}
