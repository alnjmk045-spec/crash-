import { requireUser } from '@/lib/auth';
import { ok, handleError, ApiError } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';
import { getTelegramConfig, tgCall, clearTelegramCache, appUrl } from '@/lib/telegram';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Register (or refresh) the Telegram webhook.
 *
 * The bot only starts answering once Telegram knows where to POST updates, and
 * that has to be re-done every time the production domain changes. Owners can
 * therefore hit this endpoint instead of hand-crafting a `setWebhook` call.
 */
export async function POST() {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'settings.write');

    clearTelegramCache();
    const { token, botUsername } = await getTelegramConfig();
    if (!token) throw new ApiError(422, 'لم يتم ضبط توكن البوت (TELEGRAM_BOT_TOKEN)', 'NO_TOKEN');

    const url = appUrl('/api/telegram/webhook');
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET || undefined;

    const set = await tgCall<boolean>('setWebhook', {
      url,
      allowed_updates: ['message', 'callback_query'],
      drop_pending_updates: true,
      ...(secret ? { secret_token: secret } : {})
    });
    if (!set) throw new ApiError(502, 'رفض تيليجرام تسجيل الويب هوك — تحقق من صحة التوكن', 'WEBHOOK_FAILED');

    const me = await tgCall<{ id: number; username: string; first_name: string }>('getMe');
    const info = await tgCall<{ url: string; pending_update_count: number; last_error_message?: string }>(
      'getWebhookInfo'
    );

    return ok({
      webhook: url,
      bot: me ? { id: me.id, username: me.username, name: me.first_name } : { username: botUsername },
      pendingUpdates: info?.pending_update_count ?? 0,
      lastError: info?.last_error_message ?? null
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Current webhook health, without changing anything. */
export async function GET() {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'settings.read');
    const { token } = await getTelegramConfig();
    if (!token) return ok({ configured: false, webhook: null, bot: null });

    const me = await tgCall<{ id: number; username: string; first_name: string }>('getMe');
    const info = await tgCall<{ url: string; pending_update_count: number; last_error_message?: string }>(
      'getWebhookInfo'
    );
    return ok({
      configured: true,
      bot: me ? { id: me.id, username: me.username, name: me.first_name } : null,
      webhook: info?.url || null,
      pendingUpdates: info?.pending_update_count ?? 0,
      lastError: info?.last_error_message ?? null
    });
  } catch (e) {
    return handleError(e);
  }
}
