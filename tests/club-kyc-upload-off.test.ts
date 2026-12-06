import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';

/**
 * Identity-document upload is off.
 *
 * The club holds no real money, so nothing needs proving to play, and the old
 * route stored a member's real ID card as base64 in Postgres with no route that
 * could ever display or delete it. The control is gone from the page and the
 * server refuses the POST, so a stale tab cannot still send one. Rows already
 * stored are left alone.
 */
describe('club identity-document upload is off', () => {
  const route = readFileSync('src/app/api/club/kyc/route.ts', 'utf8');
  const page = readFileSync('src/components/club/AccountClient.tsx', 'utf8');

  it('refuses the upload server-side with a plain Arabic message', () => {
    expect(route).toMatch(/export async function POST/);
    expect(route).toMatch(/KYC_UPLOAD_DISABLED/);
    expect(route).toMatch(/403/);
    expect(route).toMatch(/النادي لا يستقبل مستندات هوية/);
  });

  it('refuses it before anything is parsed or stored', () => {
    const post = route.slice(route.indexOf('export async function POST'));
    expect(post).not.toMatch(/readJson/);
    expect(post).not.toMatch(/clubKycDocument\.create/);
    expect(post).not.toMatch(/schema\.parse/);
    expect(post).not.toMatch(/checkRateLimit/);
  });

  it('still needs a signed-in club account, so anonymous callers learn nothing', () => {
    const post = route.slice(route.indexOf('export async function POST'));
    expect(post).toMatch(/requireClubAccount\(\)/);
  });

  it('keeps the list of what is already on file, without the image', () => {
    expect(route).toMatch(/export async function GET/);
    const get = route.slice(route.indexOf('export async function GET'), route.indexOf('export async function POST'));
    expect(get).toMatch(/clubKycDocument\.findMany/);
    expect(get).not.toMatch(/\bdata: true/);
  });

  it('has no upload control left on the account page', () => {
    expect(page).not.toMatch(/type="file"/);
    expect(page).not.toMatch(/KycUploader/);
    expect(page).not.toMatch(/readAsDataURL/);
    expect(page).not.toMatch(/\/api\/club\/kyc/);
    expect(page).toMatch(/لا يستقبل مستندات هوية/);
  });

  it('does not touch the deposit or withdrawal paths', () => {
    for (const forbidden of ['club/deposit', 'club/withdraw', 'agent/payouts', 'wallet.ts']) {
      expect(route.includes(forbidden), `kyc route must not reference ${forbidden}`).toBe(false);
    }
  });
});
