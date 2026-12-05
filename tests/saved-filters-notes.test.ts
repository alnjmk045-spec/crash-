import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const repo = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('saved filters', () => {
  const api = repo('src/app/api/admin/saved-filters/route.ts');
  const schema = repo('prisma/schema.prisma');
  const component = repo('src/components/admin/SavedViews.tsx');

  it('scopes every view to its owner', () => {
    expect(api).toContain('where: { userId: actor.id, ...(scope ? { scope } : {}) }');
    expect(api).toContain('deleteMany({ where: { id, userId: actor.id } })');
    expect(schema).toContain('@@unique([userId, scope, name])');
  });

  it('never interprets the stored params on the server', () => {
    // params is JSON the page itself built; the API only stores and returns it.
    expect(api).not.toContain('params.');
    expect(api).toContain('params: body.params');
    expect(component).toContain('onApply(v.params)');
  });

  it('checks the page permission of the scope it is asked for', () => {
    expect(api).toContain("users: 'users.read'");
    expect(api).toContain("audit: 'audit.read'");
    expect(api).toContain('SCOPE_PERMISSION[body.scope]');
  });

  it('is wired into a real list page', () => {
    expect(repo('src/app/admin/users/page.tsx')).toContain('<SavedViews');
    expect(repo('src/app/admin/audit/page.tsx')).toContain('<SavedViews');
  });

  it('ships the migration with a rollback in both places', () => {
    const dir = 'prisma/migrations/20261280000002_saved_filters';
    expect(existsSync(join(__dirname, '..', dir, 'rollback.sql'))).toBe(true);
    expect(existsSync(join(__dirname, '..', 'docs/rollback/20261280000002_saved_filters.sql'))).toBe(true);
  });
});

describe('admin notes', () => {
  const api = repo('src/app/api/admin/notes/route.ts');
  const schema = repo('prisma/schema.prisma');
  const page = repo('src/app/admin/notes/page.tsx');

  it('stores notes against a typed target and an author', () => {
    expect(schema).toContain('model AdminNote');
    expect(schema).toContain('@@index([targetType, targetId, createdAt])');
    expect(api).toContain('authorId: actor.id');
  });

  it('audits creation and deletion', () => {
    expect(api).toContain("action: 'ADMIN_NOTE_CREATE'");
    expect(api).toContain("action: 'ADMIN_NOTE_DELETE'");
  });

  it("does not let one admin delete another admin's note", () => {
    expect(api).toContain('if (note.authorId !== actor.id && !isRootActor(actor))');
  });

  it('says plainly that notes are internal', () => {
    expect(page).toContain('لا تظهر للعضو');
    expect(page).toContain('ولا يقرأها أي قرار آلي');
  });

  it('ships the migration with a rollback in both places', () => {
    const dir = 'prisma/migrations/20261280000003_admin_notes';
    expect(existsSync(join(__dirname, '..', dir, 'rollback.sql'))).toBe(true);
    expect(existsSync(join(__dirname, '..', 'docs/rollback/20261280000003_admin_notes.sql'))).toBe(true);
    expect(repo(`${dir}/rollback.sql`)).toContain('DROP TABLE IF EXISTS "AdminNote"');
  });
});
