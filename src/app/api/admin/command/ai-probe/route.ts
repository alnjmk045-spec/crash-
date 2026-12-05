import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { handleError, ok } from '@/lib/http';
import { loadAiConfig } from '@/lib/aiConfig';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Live probe of the configured AI provider.
 *
 * One real HTTP call to the provider's model-list endpoint with the stored key.
 * It reports status, latency and the provider's own error text — never the key.
 */
export async function POST() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.read');

    const cfg = await loadAiConfig();
    if (!cfg.key) {
      return ok({ configured: false, ok: false, status: 0, latencyMs: 0, message: 'مفيش مفتاح محفوظ' });
    }

    const isGemini = cfg.provider === 'gemini';
    const url = isGemini ? `${cfg.baseUrl}/models?key=${encodeURIComponent(cfg.key)}` : `${cfg.baseUrl}/models`;
    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: isGemini ? {} : { Authorization: `Bearer ${cfg.key}` },
        signal: controller.signal,
        cache: 'no-store'
      });
      const latencyMs = Date.now() - started;
      const text = await res.text();
      let message = '';
      try {
        const parsed = JSON.parse(text) as { error?: { message?: string }; data?: unknown[]; models?: unknown[] };
        if (res.ok) {
          const count = Array.isArray(parsed.data) ? parsed.data.length : Array.isArray(parsed.models) ? parsed.models.length : null;
          message = count === null ? 'الاتصال ناجح' : `الاتصال ناجح — ${count} موديل متاح`;
        } else {
          message = parsed.error?.message ?? text.slice(0, 200);
        }
      } catch {
        message = res.ok ? 'الاتصال ناجح' : text.slice(0, 200);
      }
      return ok({ configured: true, ok: res.ok, status: res.status, latencyMs, message, provider: cfg.provider, model: cfg.model });
    } finally {
      clearTimeout(timer);
    }
  } catch (e) {
    return handleError(e);
  }
}
