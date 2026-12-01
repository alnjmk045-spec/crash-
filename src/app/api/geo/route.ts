import { ok, clientIp } from '@/lib/http';
import { detectCountry, maskIp } from '@/lib/geo';
import { getCountry, flagOf } from '@/lib/countries';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Tells the client what country its connection appears to come from, so the
 * signup form can preselect it and the account screen can show the difference
 * between the declared country and the real one.
 *
 * Only the masked IP leaves the server; the full address is never returned.
 */
export async function GET(req: Request) {
  const code = detectCountry(req);
  const country = getCountry(code);
  return ok({
    detected: code,
    flag: code ? flagOf(code) : null,
    nameAr: country?.nameAr ?? null,
    nameEn: country?.nameEn ?? null,
    ip: maskIp(clientIp(req))
  });
}
