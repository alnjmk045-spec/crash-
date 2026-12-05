import { requireStaff } from '@/lib/auth';
import { permissionsFor, requirePermission } from '@/lib/rbac';
import { fail, handleError } from '@/lib/http';
import { screenByKey } from '@/lib/command/screens';
import { collectScreen } from '@/lib/command/collect';
import { parseRange } from '@/lib/command/range';
import { exportFilename, toCsv, type CsvColumn } from '@/lib/command/csv';
import { isFlagEnabled } from '@/lib/command/flags';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * CSV export of a COMMAND CENTER screen: the KPI block first, then every table
 * the screen produced, each with a section header. The same data the screen
 * shows — the export never adds or estimates a number.
 */
export async function GET(req: Request) {
  try {
    const actor = await requireStaff();
    const url = new URL(req.url);
    const def = screenByKey(url.searchParams.get('screen'));
    if (!def) return fail(404, 'شاشة غير معروفة / Unknown screen', 'NOT_FOUND');
    await requirePermission(actor, def.permission);
    if (!(await isFlagEnabled('command.export'))) {
      return fail(403, 'التصدير متوقف من مفاتيح الميزات', 'EXPORT_DISABLED');
    }

    const permissions = await permissionsFor(actor);
    const range = parseRange(url.searchParams.get('range'));
    const payload = await collectScreen(def.key, {
      range,
      now: new Date(),
      permissions,
      isRoot: Boolean(actor.isRoot || actor.role === 'ROOT_ADMIN')
    });

    const sections: string[] = [];
    sections.push(toCsv([{ key: 'label', label: 'المؤشر' }, { key: 'value', label: 'القيمة' }], payload.kpis.map((k) => ({ label: k.label, value: k.value }))));
    for (const table of payload.tables) {
      const cols: CsvColumn[] = table.columns.map((c) => ({ key: c.key, label: c.label }));
      sections.push(`\r\n${table.title}\r\n${toCsv(cols, table.rows).replace('\uFEFF', '')}`);
    }
    if (payload.unavailable.length) {
      sections.push(
        `\r\nبيانات غير متاحة\r\n${toCsv(
          [{ key: 'what', label: 'البند' }, { key: 'why', label: 'السبب' }],
          payload.unavailable.map((u) => ({ what: u.what, why: u.why }))
        ).replace('\uFEFF', '')}`
      );
    }

    const body = `\uFEFF${def.ar} — ${def.en}\r\nالنافذة: ${range.label}\r\nتم التوليد: ${new Date().toISOString()}\r\n\r\n${sections.join('')}`;

    return new Response(body, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${exportFilename(def.key, range.key)}"`,
        'Cache-Control': 'no-store'
      }
    });
  } catch (e) {
    return handleError(e);
  }
}
