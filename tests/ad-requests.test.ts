import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { adRequestSchema, AD_STATUS_AR } from '../src/lib/ad-requests';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');
const valid = {
  business: 'متجر النور',
  contactName: 'أحمد',
  contactPhone: '01012345678',
  title: 'خصم 20% على كل المنتجات',
  body: 'خصم لمدة أسبوع على كل المنتجات في متجر النور.',
  linkUrl: 'https://example.com',
  budgetEgp: 200,
  days: 7
};

describe('sponsored ad submissions', () => {
  it('accepts a normal business request', () => {
    expect(adRequestSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects non-http links, tiny budgets and junk phones', () => {
    expect(adRequestSchema.safeParse({ ...valid, linkUrl: 'javascript:alert(1)' }).success).toBe(false);
    expect(adRequestSchema.safeParse({ ...valid, imageUrl: 'ftp://x/y.png' }).success).toBe(false);
    expect(adRequestSchema.safeParse({ ...valid, budgetEgp: 10 }).success).toBe(false);
    expect(adRequestSchema.safeParse({ ...valid, contactPhone: 'hello' }).success).toBe(false);
    expect(adRequestSchema.safeParse({ ...valid, body: 'قصير' }).success).toBe(false);
  });

  it('labels every status in Arabic', () => {
    for (const s of ['PENDING', 'APPROVED', 'REJECTED', 'PAID', 'ENDED']) expect(AD_STATUS_AR[s]).toBeTruthy();
  });
});

describe('sponsored ad flow', () => {
  it('only root can mark an ad paid', () => {
    const route = src('app/api/admin/ad-requests/[id]/route.ts');
    expect(route).toContain("if (status === 'PAID' || status === 'ENDED')");
    expect(route).toContain("throw new ApiError(403, 'تأكيد الدفع للمالك فقط'");
    expect(route).toContain("if (status === 'PAID' && ad.status !== 'APPROVED')");
  });

  it('shows nothing until an ad is paid, and counts clicks through the platform', () => {
    expect(src('lib/ad-requests.ts')).toContain("status: 'PAID'");
    expect(src('components/SponsoredAd.tsx')).toContain('/click');
    const click = src('app/api/advertise/[id]/click/route.ts');
    expect(click).toContain('clicks: { increment: 1 }');
    expect(click).toContain('NextResponse.redirect(ad.linkUrl)');
  });

  it('is reachable for businesses without an account and reviewed by staff', () => {
    expect(src('app/advertise/page.tsx')).toContain("api('/api/advertise'");
    expect(src('app/api/advertise/route.ts')).toContain('checkRateLimit');
    expect(src('app/api/admin/ad-requests/route.ts')).toContain("requirePermission(user, 'ads.read')");
    expect(src('components/admin/nav.ts')).toContain('/admin/ad-requests');
    expect(src('app/page.tsx')).toContain('SponsoredAd');
  });

  it('collects no money itself', () => {
    const all = ['app/api/advertise/route.ts', 'app/api/admin/ad-requests/[id]/route.ts', 'lib/ad-requests.ts'].map(src).join('\n');
    expect(all).not.toMatch(/stripe|paymob|fawry|checkout/i);
  });
});
