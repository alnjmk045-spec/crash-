/**
 * What points are worth, in one place.
 *
 * The site said two different things at once: the FAQ promised conversion to
 * earnings at a stated rate while the footer said cash withdrawal is disabled,
 * which reads as a platform that calls points money on one page and refuses to
 * pay on another. These two sentences are the single source for every page that
 * mentions the value, so the wording cannot drift page by page again.
 *
 * The rate and the minimum are the owner's: 100 points = 1 EGP, 5,000 points
 * minimum. Conversion into the earnings balance works today; cash withdrawal is
 * paused until live mode is enabled.
 */
export const POINTS_VALUE_AR =
  'النقاط مكافآت داخلية بقيمة معلنة: كل 100 نقطة = 1 جنيه، والحد الأدنى للتحويل 5,000 نقطة. التحويل من النقاط لرصيد الأرباح شغّال من المحفظة، والسحب متوقف لحد ما وضع التشغيل الحقيقي يتفعّل.';

export const POINTS_VALUE_EN =
  'Points are in-app rewards with a stated value: every 100 points = 1 EGP, and the minimum conversion is 5,000 points. Converting points into your earnings balance works from the wallet; withdrawals are paused until live mode is enabled.';
