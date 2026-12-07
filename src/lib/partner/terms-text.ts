/**
 * The partner agreement text, kept in its own module with no server-only
 * imports so the partner page can render the exact same clauses the server
 * hashes. The hash itself lives in foundation.ts.
 *
 * Every clause describes what the code already does: the rates are the accrual
 * rates in src/lib/partners.ts, the cap is the monthly cap setting, the floor
 * and the dual approval are the existing points redemption rules.
 *
 * Changing any clause means bumping AGREEMENT_VERSION in foundation.ts, because
 * the accepted version is stored per partner.
 */
export const AGREEMENT_CLAUSES_AR = [
  'البرنامج مجاني، والتقديم عليه مش بيلزمك بأي مبلغ.',
  'عمولتك بالنقاط من أرباح الأعضاء اللي سجّلوا من رابطك: 10% للمستوى الأول، و3% للتاني، و1% للتالت.',
  'العمولة بتتحسب على نقاط الأرباح الفعلية بس. البونص والتعديلات الإدارية والإيداعات والعمولات نفسها مش داخلين في الحساب.',
  'العمولة بتفضل «مستحق» لحد ما الإدارة تعتمدها، وبعد الاعتماد بتتحوّل نقاط في رصيدك.',
  'في سقف شهري للعمولة (50,000 نقطة حالياً)، والمنصة تقدر تغيّره وأي تغيير بيسري من الشهر اللي بعده.',
  'الحسابات الوهمية والإحالة الذاتية وتكرار التسجيل من نفس الشخص بتلغي العمولة كلها.',
  'تحويل النقاط لفلوس بيمشي على قواعد الاستبدال العادية على المنصة: 5,000 نقطة كحد أدنى، وموافقة مزدوجة على الصرف.',
  'البرنامج مش وظيفة ولا شراكة قانونية ولا وكالة، والمنصة تقدر توقف الحساب لو فيه مخالفة.',
  'تقدر توقف مشاركتك في أي وقت من صفحة الشراكة.'
] as const;

/** The full text, one clause per line, as shown and hashed. */
export const AGREEMENT_TERMS_AR = AGREEMENT_CLAUSES_AR.join('\n');
