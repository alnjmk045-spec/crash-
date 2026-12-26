/**
 * "Has this person actually played a game yet?" - a browser-local flag the
 * first-session prompts read. It records nothing about a round or a balance: it
 * is only set once a play request has come back from the server, so the install
 * banner and the notification prompt stay out of a new player's first minutes.
 */
const KEY = 'fortress_played_at';

export function markPlayed(): void {
  try {
    if (!localStorage.getItem(KEY)) localStorage.setItem(KEY, String(Date.now()));
  } catch {
    /* storage blocked (private mode): the prompts simply stay hidden */
  }
}

export function hasPlayed(): boolean {
  try {
    const at = Number(localStorage.getItem(KEY));
    return Number.isFinite(at) && at > 0;
  } catch {
    return false;
  }
}
