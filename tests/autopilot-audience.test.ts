import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const repo = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('autopilot audience scope', () => {
  const src = repo('src/lib/autopilot.ts');

  it('resolves a staff notice to staff only, before any follower targeting runs', () => {
    const staffGuard = src.indexOf("rule.audience === 'STAFF'");
    const followerTargeting = src.indexOf('if (rule.minFollowers > 0)');
    expect(staffGuard).toBeGreaterThan(-1);
    expect(followerTargeting).toBeGreaterThan(-1);
    // The guard must return before the follower logic, so a staff notice can
    // never pick up members through minFollowers or activity targeting.
    expect(staffGuard).toBeLessThan(followerTargeting);
  });

  it('limits the staff set to staff and root admins', () => {
    const guard = src.slice(src.indexOf("rule.audience === 'STAFF'"), src.indexOf("if (rule.audience === 'CREATORS')"));
    expect(guard).toContain("role: 'STAFF'");
    expect(guard).toContain('isRoot: true');
    expect(guard).toContain("role: 'ROOT_ADMIN'");
  });

  it('has an audience column with a safe default in the schema', () => {
    const schema = repo('prisma/schema.prisma');
    expect(schema).toContain('enum AutoPilotAudience');
    expect(schema).toMatch(/audience\s+AutoPilotAudience\s+@default\(EVERYONE\)/);
  });

  it('ships the migration with a rollback next to it', () => {
    const dir = 'prisma/migrations/20261270000000_autopilot_audience';
    expect(existsSync(join(__dirname, '..', dir, 'migration.sql'))).toBe(true);
    const sql = repo(`${dir}/migration.sql`);
    expect(sql).toContain('IF NOT EXISTS');
    expect(sql).toContain('DEFAULT \'EVERYONE\'');
    expect(existsSync(join(__dirname, '..', 'docs/rollback/20261270000000_autopilot_audience.sql'))).toBe(true);
  });

  it('lets an admin set the audience when saving a rule', () => {
    const route = repo('src/app/api/admin/autopilot/route.ts');
    expect(route).toContain("z.enum(['EVERYONE', 'CREATORS', 'STAFF'])");
  });
});
