import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');

const MIGRATIONS = join(__dirname, '..', 'prisma', 'migrations');
const auditDir = readdirSync(MIGRATIONS).find((d) => d.endsWith('_oracle_audit'));

/** Every value in the AuditAction enum, in schema order. */
function auditEnumValues(): string[] {
  const schema = read('prisma/schema.prisma');
  const body = schema.split('enum AuditAction {')[1].split('}')[0];
  return body
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('//'));
}

describe('ORACLE proposal audit trail', () => {
  it('ships its own migration, named after a timestamp later than the last one at the time', () => {
    expect(auditDir).toBeTruthy();
    // Later migrations may land after this one, so it cannot be asserted to be
    // the newest forever. What matters is that it sorts after everything that
    // existed when it was written, so `migrate deploy` applies it in order.
    const previous = '20270102001400_partner_support';
    expect(auditDir! > previous).toBe(true);
  });

  it('adds exactly one enum value and nothing else', () => {
    const sql = read(`prisma/migrations/${auditDir}/migration.sql`);
    const statements = sql
      .split('\n')
      .filter((l) => l.trim() && !l.trim().startsWith('--'));
    expect(statements).toHaveLength(1);
    expect(statements[0]).toContain('ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS');
    expect(statements[0]).toContain("'ORACLE_PROPOSAL_CREATE'");
    // Nothing destructive or schema-widening in the same file.
    expect(sql).not.toMatch(/DROP\s+TABLE|DROP\s+COLUMN|CREATE\s+TABLE|ALTER\s+TABLE/i);
  });

  it('keeps the value in the schema so the client and the database agree', () => {
    expect(auditEnumValues()).toContain('ORACLE_PROPOSAL_CREATE');
  });

  it('gives the migration an executable rollback that refuses to rewrite history', () => {
    const sql = read(`prisma/migrations/${auditDir}/rollback.sql`);
    expect(sql).toContain('BEGIN;');
    expect(sql).toContain('COMMIT;');
    expect(sql).toContain('RAISE EXCEPTION');
    expect(sql).toContain('SELECT 1 FROM "AuditLog" WHERE "action" = \'ORACLE_PROPOSAL_CREATE\'');
    expect(sql).toContain('CREATE TYPE "AuditAction" AS ENUM');
    expect(sql).toContain('ALTER TABLE "AuditLog"');
    expect(sql).toContain(`DELETE FROM "_prisma_migrations" WHERE migration_name = '${auditDir}'`);
  });

  it('rebuilds the enum without the new value, so the rollback matches the schema', () => {
    const sql = read(`prisma/migrations/${auditDir}/rollback.sql`);
    const block = sql.split('CREATE TYPE "AuditAction" AS ENUM (')[1].split(');')[0];
    const rolledBack = block
      .split(',')
      .map((v) => v.trim().replace(/^'|'$/g, ''))
      .filter(Boolean);
    expect(rolledBack).toEqual(auditEnumValues().filter((v) => v !== 'ORACLE_PROPOSAL_CREATE'));
  });

  it('writes the audit row in the same transaction as the proposal', () => {
    const lib = read('src/lib/oracle/proposals.ts');
    const fn = lib.split('export async function createProposal')[1].split('export async function listProposals')[0];
    expect(fn).toContain('prisma.$transaction');
    expect(fn).toContain('tx.oracleProposal.create');
    expect(fn).toContain('tx.auditLog.create');
    expect(fn).toContain("action: 'ORACLE_PROPOSAL_CREATE'");
    expect(fn).toContain('actorId: args.proposedBy');
    expect(fn).toContain("targetType: 'OracleProposal'");
    expect(fn).toContain('targetId: proposal.id');
    // The row says where it came from and that nothing was performed.
    expect(fn).toContain('source:');
    expect(fn).toContain('performedAction: false');
    // Audit write must not be swallowed: no .catch on it inside the transaction.
    expect(fn).not.toMatch(/tx\.auditLog\.create[\s\S]{0,400}\.catch\(/);
  });

  it('names the person who clicked, from the authenticated actor', () => {
    const route = read('src/app/api/oracle/proposals/route.ts');
    expect(route).toContain('proposedBy: actor.user.id');
  });

  it('keeps the proposal itself pending and harmless', () => {
    const lib = read('src/lib/oracle/proposals.ts');
    const fn = lib.split('export async function createProposal')[1].split('export async function listProposals')[0];
    expect(fn).not.toMatch(/balanceRequest|payout|supportTicket|user\.update/i);
    // A new proposal is never created as decided or done.
    expect(fn).not.toMatch(/status:\s*'(APPROVED|DONE|REJECTED)'/);
  });
});
