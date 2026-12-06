/**
 * The one-shot play route answers with either a demo result or a settled
 * round, and api() has already unwrapped the { ok, data } envelope by the time
 * the client sees it. Picking the right side is the one decision the client
 * makes about that payload, so it lives here where a test can hold it: a demo
 * must read `result`, a signed-in round must read `round`.
 */
export type OneShotPayload<T> = { demo?: boolean; result?: T; round?: T };

export function pickOneShotRound<T>(payload: OneShotPayload<T> | null | undefined): T | null {
  if (!payload) return null;
  return (payload.demo ? payload.result : payload.round) ?? null;
}
