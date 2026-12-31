import type { SessionPayload } from './auth';

/**
 * The platform lock.
 *
 * Kareem asked on 31 Dec for the live platform to be closed while it is being
 * rebuilt: a visitor sees the development screen and can reach nothing, while
 * his own account keeps working. Flipped by LOCKDOWN_MODE=on in the
 * environment, so it can be lifted with one variable and one deploy.
 */
export const LOCKDOWN = process.env.LOCKDOWN_MODE === 'on';

export function isOwnerSession(session: SessionPayload | null): boolean {
  if (!session) return false;
  return session.isRoot || session.role === 'ROOT_ADMIN';
}
