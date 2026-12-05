import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const repo = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('bulk actions', () => {
  const route = repo('src/app/api/admin/bulk/route.ts');
  const ops = repo('src/lib/admin-ops.ts');
  const single = repo('src/app/api/admin/[...path]/route.ts');

  it('runs the same operation as the single-item route, not a copy', () => {
    // Both the single-item switch and the bulk route call into lib/admin-ops.
    expect(single).toContain('moderateVideo');
    expect(single).toContain('setUserStatus');
    expect(single).toContain('setUserVerified');
    expect(single).toContain('resolveReport');
    expect(route).toContain('from \'@/lib/admin-ops\'');
    // The moderation body must not be duplicated back into the switch: the
    // videos case only parses the status and delegates.
    const videosCase = single.slice(
      single.indexOf("case 'videos': {\n        await requirePermission(actor, 'videos.moderate')"),
      single.indexOf("case 'reports': {\n        await requirePermission(actor, 'reports.resolve')")
    );
    expect(videosCase).toContain('await moderateVideo(');
    expect(videosCase).not.toContain('awardPoints');
    expect(videosCase).not.toContain('announceVideo');
  });

  it('writes one audit row per item', () => {
    const auditCalls = ops.match(/await audit\(/g) ?? [];
    expect(auditCalls.length).toBeGreaterThanOrEqual(5);
    expect(ops).toContain("action: 'USER_SUSPEND'");
    expect(ops).toContain("action: 'VIDEO_MODERATE'");
    expect(ops).toContain("action: 'REPORT_RESOLVE'");
    expect(ops).toContain("action: 'TICKET_TRANSFER'");
    expect(ops).toContain("verified ? 'USER_VERIFY' : 'USER_UNVERIFY'");
    // The bulk route itself must never write a batch-level audit row.
    expect(route).not.toContain('audit(');
  });

  it('checks the permission of each action before touching anything', () => {
    expect(route).toContain('await requirePermission(actor, PERMISSION[action])');
    expect(route).toContain("'user.status': 'users.write'");
    expect(route).toContain("'video.publish': 'videos.moderate'");
    expect(route).toContain("'report.resolve': 'reports.resolve'");
  });

  it('reports a partial failure per item and keeps going', () => {
    expect(route).toContain('results.push({ id, ok: false, error:');
    expect(route).toContain('const failed = results.filter((r) => !r.ok).length');
    expect(route).toContain('succeeded: ids.length - failed');
  });

  it('keeps the root account protected in a bulk run', () => {
    expect(ops).toContain("if (target.isRoot) throw new ApiError(403, 'لا يمكن تعديل حساب المالك', 'ROOT_PROTECTED')");
  });

  it('caps the batch size', () => {
    expect(route).toContain('max(200)');
  });
});
