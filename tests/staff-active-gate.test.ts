import { beforeEach, describe, expect, it, vi } from 'vitest';

const prismaMock = {
  user: { findUnique: vi.fn() },
  staffMember: { findUnique: vi.fn() },
  staffShift: { findUnique: vi.fn() }
};

vi.mock('@/lib/db', () => ({ prisma: prismaMock }));
vi.mock('next/headers', () => ({ cookies: () => ({ get: () => ({ value: 'session-token' }) }) }));
vi.mock('jose', () => ({
  jwtVerify: async () => ({ payload: { sub: 'user-1', username: 'sam', role: 'STAFF', isRoot: false } }),
  SignJWT: class {
    setProtectedHeader() {
      return this;
    }
    setExpirationTime() {
      return this;
    }
    async sign() {
      return 'token';
    }
  }
}));
vi.mock('@/lib/sessions', () => ({ isSessionRevoked: async () => false }));

const { requireStaff } = await import('@/lib/auth');

const staffUser = {
  id: 'user-1',
  username: 'sam',
  role: 'STAFF' as const,
  isRoot: false,
  status: 'ACTIVE' as const,
  totpEnabled: true
};

async function errorCode(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (e) {
    return (e as { code?: string }).code ?? 'THROWN';
  }
}

describe('requireStaff enforces an inactive staff row', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.user.findUnique.mockResolvedValue(staffUser);
    prismaMock.staffShift.findUnique.mockResolvedValue(null);
  });

  it('refuses an inactive staff member', async () => {
    prismaMock.staffMember.findUnique.mockResolvedValue({ active: false });
    expect(await errorCode(requireStaff)).toBe('STAFF_INACTIVE');
  });

  it('lets an active staff member through', async () => {
    prismaMock.staffMember.findUnique.mockResolvedValue({ active: true });
    expect(await errorCode(requireStaff)).toBeNull();
  });

  it('lets root through even with an inactive staff row', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ ...staffUser, role: 'ROOT_ADMIN', isRoot: true });
    prismaMock.staffMember.findUnique.mockResolvedValue({ active: false });
    expect(await errorCode(requireStaff)).toBeNull();
    // Root is exempt: the row is never even read.
    expect(prismaMock.staffMember.findUnique).not.toHaveBeenCalled();
  });

  it('keeps a legacy staff account with no staff row working', async () => {
    // No row means no department and no permissions (permissionsFor returns []),
    // but it is not the same fact as "switched off", so it is not refused here.
    prismaMock.staffMember.findUnique.mockResolvedValue(null);
    expect(await errorCode(requireStaff)).toBeNull();
  });

  it('refuses an inactive account before it reaches the 2FA check', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ ...staffUser, totpEnabled: false });
    prismaMock.staffMember.findUnique.mockResolvedValue({ active: false });
    expect(await errorCode(requireStaff)).toBe('STAFF_INACTIVE');
  });
});

describe('the gate sits on the single entry every admin request uses', () => {
  const repo = (p: string) => require('fs').readFileSync(require('path').join(__dirname, '..', p), 'utf8');

  it('is inside requireStaff, before the 2FA and shift checks', () => {
    const auth = repo('src/lib/auth.ts');
    const fn = auth.slice(auth.indexOf('export async function requireStaff'));
    const inactive = fn.indexOf("'STAFF_INACTIVE'");
    const twofa = fn.indexOf('ADMIN_2FA_REQUIRED');
    const shift = fn.indexOf('OUTSIDE_SHIFT');
    expect(inactive).toBeGreaterThan(-1);
    expect(inactive).toBeLessThan(twofa);
    expect(inactive).toBeLessThan(shift);
  });

  it('covers an endpoint guarded only by requireStaff and one guarded by a permission', () => {
    const alerts = repo('src/app/api/admin/alerts/route.ts');
    expect(alerts).toContain('await requireStaff()');
    expect(alerts).not.toContain('requirePermission(');

    const catchAll = repo('src/app/api/admin/[...path]/route.ts');
    expect(catchAll).toContain("case 'stats': {\n        await requirePermission(actor, 'users.read');");
    expect(catchAll).toContain('await requireStaff();');
  });
});
