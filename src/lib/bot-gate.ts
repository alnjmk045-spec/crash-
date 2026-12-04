/**
 * Which bot features need a platform account.
 *
 * Player features (points, wallet, casino, rewards, referral...) only work for a linked account.
 * Signup, linking and hiring stay open to everyone, so a new person can join from the bot itself.
 */

export const ACCOUNT_FREE_COMMANDS = [
  '/start',
  '/menu',
  '/help',
  '/id',
  '/link',
  '/register',
  '/jobs',
  '/careers',
  '/cancel'
] as const;

export const ACCOUNT_FREE_CALLBACKS = ['menu:home', 'menu:link', 'menu:help'] as const;

/** True when this command should only run for someone who has (and linked) an account. */
export function commandNeedsAccount(cmd: string): boolean {
  return !(ACCOUNT_FREE_COMMANDS as readonly string[]).includes(cmd);
}

/** True when this button should only work for someone who has (and linked) an account. */
export function callbackNeedsAccount(data: string): boolean {
  if (data.startsWith('reg:') || data.startsWith('job:')) return false;
  return !(ACCOUNT_FREE_CALLBACKS as readonly string[]).includes(data);
}
