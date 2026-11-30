/**
 * One-off setup: stores the bot token + owner id in the Setting table and
 * registers the webhook with Telegram.
 *
 * Usage (never commit the token):
 *   TELEGRAM_BOT_TOKEN=... TELEGRAM_OWNER_ID=... APP_URL=https://... \
 *     npx tsx scripts/telegram-setup.ts
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const ownerId = process.env.TELEGRAM_OWNER_ID;
  const appUrl = process.env.APP_URL || 'https://kemo-vip-predictor-crash22.vercel.app';

  if (!token) throw new Error('TELEGRAM_BOT_TOKEN is required');
  if (!ownerId) throw new Error('TELEGRAM_OWNER_ID is required');

  await prisma.setting.upsert({
    where: { key: 'telegram.bot.token' },
    create: { key: 'telegram.bot.token', value: token },
    update: { value: token }
  });
  await prisma.setting.upsert({
    where: { key: 'telegram.owner.id' },
    create: { key: 'telegram.owner.id', value: ownerId },
    update: { value: ownerId }
  });
  const meRes0 = await fetch(`https://api.telegram.org/bot${token}/getMe`);
  const meJson = (await meRes0.json()) as { ok: boolean; result?: { username?: string } };
  const botUsername = meJson.result?.username;
  if (botUsername) {
    await prisma.setting.upsert({
      where: { key: 'telegram.bot.username' },
      create: { key: 'telegram.bot.username', value: botUsername },
      update: { value: botUsername }
    });
  }
  console.log('stored token + owner id + username in Setting table:', botUsername);

  const webhookUrl = `${appUrl}/api/telegram/webhook`;
  const setRes = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      url: webhookUrl,
      allowed_updates: ['message', 'callback_query'],
      drop_pending_updates: true
    })
  });
  console.log('setWebhook:', JSON.stringify(await setRes.json()));

  // Register the slash-command list so Telegram shows a proper menu.
  const commands = [
    { command: 'menu', description: 'القائمة الرئيسية بالأزرار' },
    { command: 'balance', description: 'رصيدك ونقاطك' },
    { command: 'daily', description: 'مكافأة اليوم' },
    { command: 'shorts', description: 'الفيديوهات القصيرة' },
    { command: 'games', description: 'ألعاب النقاط' },
    { command: 'casino', description: 'طاولات الكازينو' },
    { command: 'rewards', description: 'مركز المكافآت' },
    { command: 'wallet', description: 'المحفظة والأرصدة' },
    { command: 'vip', description: 'عضوية VIP' },
    { command: 'top', description: 'المتصدرون' },
    { command: 'invite', description: 'دعوة الأصدقاء' },
    { command: 'link', description: 'ربط الحساب بكود' },
    { command: 'download', description: 'تحميل التطبيق' },
    { command: 'support', description: 'الدعم الفني' },
    { command: 'help', description: 'كل الأوامر' }
  ];
  const cmdRes = await fetch(`https://api.telegram.org/bot${token}/setMyCommands`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ commands })
  });
  console.log('setMyCommands:', JSON.stringify(await cmdRes.json()));

  const infoRes = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
  console.log('getWebhookInfo:', JSON.stringify(await infoRes.json()));

  const meRes = await fetch(`https://api.telegram.org/bot${token}/getMe`);
  console.log('getMe:', JSON.stringify(await meRes.json()));

  const testRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      chat_id: ownerId,
      text: '✅ تم تفعيل بوت فورتريس بنجاح.\nاكتب /help لعرض الأوامر.'
    })
  });
  console.log('test message:', JSON.stringify(await testRes.json()));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
