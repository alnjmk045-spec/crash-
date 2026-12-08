/**
 * Payout rows that are not member requests.
 *
 * One row in production stores a payout no member ever requested (USD, no
 * reference, no matching request path: the member endpoint hardcodes EGP).
 * Owner decision, 2026-12-08: keep the record, change nothing about it, and
 * leave it out of every total. So the row stays in the table, every aggregate
 * filters it out through the where clause below, and the admin lists show it
 * flagged so a staffer reading the screen knows what it is.
 *
 * Do not add a row here to make a number look better. This is for rows that are
 * not real payouts, with the reason recorded next to the id.
 */
export const NON_MEMBER_PAYOUTS: { id: string; reason: string }[] = [
  {
    id: 'cmx17zy4t000vedi0z2xf1byz',
    reason: 'سطر تجريبي — مش طلب عضو'
  }
];

const ids = NON_MEMBER_PAYOUTS.map((row) => row.id);

/** Filter for every payout aggregate, count and total. */
export const MEMBER_PAYOUT_WHERE = { id: { notIn: ids } };

/** Why this payout is not a member request, or null when it is a real one. */
export function nonMemberPayoutReason(id: string): string | null {
  return NON_MEMBER_PAYOUTS.find((row) => row.id === id)?.reason ?? null;
}
