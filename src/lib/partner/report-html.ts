/**
 * The partner report as a printable page. Print-to-PDF from a phone or a
 * browser shapes Arabic natively, which a hand-rolled PDF writer does not, so
 * this is the PDF path until a report has to be generated without a browser.
 * The page is laid out for A4 landscape with every column inside the page.
 */

export type ReportRow = {
  code: string;
  username: string;
  email: string;
  level: string;
  status: string;
  parent: string;
  createdAt: string;
  clicks: number;
  signups: number;
  activeMembers: number;
  pendingPoints: number;
  paidPoints: number;
};

const LEVEL_AR: Record<string, string> = { DIRECTOR: 'مدير شبكة', MANAGER: 'مدير', AGENT: 'وكيل', SUB_AGENT: 'وكيل فرعي' };
const STATUS_AR: Record<string, string> = { APPLIED: 'طلب', ACTIVE: 'نشط', SUSPENDED: 'موقوف', REJECTED: 'مرفوض' };

function esc(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function partnerReportHtml(rows: ReportRow[], generatedAt = new Date()): string {
  const totals = rows.reduce(
    (acc, r) => ({
      clicks: acc.clicks + r.clicks,
      signups: acc.signups + r.signups,
      active: acc.active + r.activeMembers,
      pending: acc.pending + r.pendingPoints,
      paid: acc.paid + r.paidPoints
    }),
    { clicks: 0, signups: 0, active: 0, pending: 0, paid: 0 }
  );

  const body = rows
    .map(
      (r) => `<tr>
      <td class="ltr">${esc(r.code)}</td>
      <td>${esc(r.username)}</td>
      <td class="ltr small">${esc(r.email)}</td>
      <td>${esc(LEVEL_AR[r.level] ?? r.level)}</td>
      <td>${esc(STATUS_AR[r.status] ?? r.status)}</td>
      <td class="ltr">${esc(r.parent)}</td>
      <td class="num">${r.clicks}</td>
      <td class="num">${r.signups}</td>
      <td class="num">${r.activeMembers}</td>
      <td class="num">${r.pendingPoints}</td>
      <td class="num">${r.paidPoints}</td>
      <td class="ltr small">${esc(r.createdAt.slice(0, 10))}</td>
    </tr>`
    )
    .join('');

  const stamp = generatedAt.toISOString().slice(0, 16).replace('T', ' ');

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<title>تقرير الشركاء — ${stamp}</title>
<style>
  @page { size: A4 landscape; margin: 10mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Noto Naskh Arabic", "Amiri", "Segoe UI", Tahoma, Arial, sans-serif; color: #111; background: #fff; }
  header { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; border-bottom: 2px solid #111; padding-bottom: 6px; margin-bottom: 10px; }
  h1 { font-size: 16pt; margin: 0; }
  .stamp { font-size: 9pt; color: #555; white-space: nowrap; border: 0; }
  .cards { display: flex; gap: 8px; margin-bottom: 10px; }
  .card { flex: 1; border: 1px solid #ccc; border-radius: 4px; padding: 6px 8px; }
  .card b { display: block; font-size: 13pt; }
  .card span { font-size: 8.5pt; color: #555; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th, td { border: 1px solid #bbb; padding: 4px 5px; font-size: 8.5pt; text-align: right; overflow-wrap: anywhere; }
  th { background: #f0f0f0; font-size: 8pt; }
  th:nth-child(1), td:nth-child(1) { width: 6%; }
  th:nth-child(2), td:nth-child(2) { width: 12%; }
  th:nth-child(3), td:nth-child(3) { width: 18%; }
  th:nth-child(4), td:nth-child(4) { width: 8%; }
  th:nth-child(5), td:nth-child(5) { width: 6.5%; }
  th:nth-child(6), td:nth-child(6) { width: 6.5%; }
  th:nth-child(7), td:nth-child(7),
  th:nth-child(8), td:nth-child(8),
  th:nth-child(9), td:nth-child(9),
  th:nth-child(10), td:nth-child(10),
  th:nth-child(11), td:nth-child(11) { width: 5.5%; }
  th:nth-child(12), td:nth-child(12) { width: 8%; }
  .num { text-align: left; font-variant-numeric: tabular-nums; }
  .ltr { direction: ltr; text-align: left; }
  .small { font-size: 7.5pt; }
  tfoot td { font-weight: bold; background: #f7f7f7; }
  footer { margin-top: 8px; font-size: 7.5pt; color: #666; }
  @media print { .noprint { display: none; } }
  .noprint { margin: 10px 0; font-size: 10pt; }
</style>
</head>
<body>
  <div class="noprint">للحفظ كـ PDF: اطبع الصفحة (Print) واختار «حفظ كـ PDF». الحجم A4 عرضي.</div>
  <header>
    <h1>تقرير الشركاء والوكلاء</h1>
    <div class="stamp" dir="ltr">FORTRESS · ${stamp} · ${rows.length}</div>
  </header>
  <div class="cards">
    <div class="card"><span>زيارات</span><b>${totals.clicks}</b></div>
    <div class="card"><span>تسجيلات</span><b>${totals.signups}</b></div>
    <div class="card"><span>أعضاء نشطين</span><b>${totals.active}</b></div>
    <div class="card"><span>نقاط مستحقة</span><b>${totals.pending}</b></div>
    <div class="card"><span>نقاط مدفوعة</span><b>${totals.paid}</b></div>
  </div>
  <table>
    <thead>
      <tr>
        <th>الكود</th><th>الشريك</th><th>البريد</th><th>المستوى</th><th>الحالة</th><th>الأب</th>
        <th>زيارات</th><th>تسجيلات</th><th>نشطين</th><th>مستحق</th><th>مدفوع</th><th>تاريخ</th>
      </tr>
    </thead>
    <tbody>${body || '<tr><td colspan="12">لا يوجد شركاء بعد.</td></tr>'}</tbody>
    <tfoot>
      <tr>
        <td colspan="6">الإجمالي</td>
        <td class="num">${totals.clicks}</td>
        <td class="num">${totals.signups}</td>
        <td class="num">${totals.active}</td>
        <td class="num">${totals.pending}</td>
        <td class="num">${totals.paid}</td>
        <td></td>
      </tr>
    </tfoot>
  </table>
  <footer>كل المبالغ بالنقاط، وتُعتمد من الإدارة قبل التحويل. لا يحتوي هذا التقرير على أي بيانات دفع.</footer>
</body>
</html>`;
}
