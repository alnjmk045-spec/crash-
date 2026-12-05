import { handleError, ok } from '@/lib/http';
import { requireClubAccount } from '@/lib/club/auth';
import { clubLedger, ensureClubWallet } from '@/lib/club/wallet';
import { clubMode } from '@/lib/club/compliance';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const account = await requireClubAccount();
    const wallet = await ensureClubWallet(account.id);
    const url = new URL(req.url);
    const take = Number(url.searchParams.get('take') || 50);
    const entries = await clubLedger(account.id, take);
    return ok({
      mode: clubMode(),
      wallet: { balance: wallet.balance, locked: wallet.locked, currency: wallet.currency },
      entries
    });
  } catch (e) {
    return handleError(e);
  }
}
