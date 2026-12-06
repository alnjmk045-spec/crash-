import { describe, expect, it, vi } from 'vitest';

/**
 * Runs the real handler with a signed-in club account and a full, valid-looking
 * payload, and proves nothing is stored: the refusal comes back as a 403 with a
 * plain Arabic message, and the Prisma write is never reached. This is the case
 * a stale tab would hit, since the page no longer offers the control at all.
 */
const mocks = vi.hoisted(() => ({
  create: vi.fn(async () => ({ id: 'doc_should_not_exist' })),
  update: vi.fn(async () => ({})),
  audit: vi.fn(async () => ({}))
}));

vi.mock('@/lib/db', () => ({
  prisma: { clubKycDocument: { create: mocks.create }, clubAccount: { update: mocks.update } }
}));
vi.mock('@/lib/club/auth', () => ({
  requireClubAccount: vi.fn(async () => ({ id: 'acct_signed_in', kycStatus: 'NONE' }))
}));
vi.mock('@/lib/club/audit', () => ({ clubAudit: mocks.audit }));

import { POST } from '@/app/api/club/kyc/route';

describe('the club KYC POST is refused for a signed-in account', () => {
  it('answers 403 with the Arabic message and stores nothing', async () => {
    const body = JSON.stringify({
      kind: 'ID',
      fileName: 'id.png',
      mimeType: 'image/png',
      // 1x1 PNG, real base64, so the old validation would have accepted it.
      data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    });
    const res = await POST(new Request('http://localhost/api/club/kyc', { method: 'POST', body }));
    expect(res.status).toBe(403);
    const json = (await res.json()) as { ok: boolean; error: { code: string; message: string } };
    expect(json.ok).toBe(false);
    expect(json.error.code).toBe('KYC_UPLOAD_DISABLED');
    expect(json.error.message).toContain('لا يستقبل مستندات هوية');
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.audit).not.toHaveBeenCalled();
  });
});
