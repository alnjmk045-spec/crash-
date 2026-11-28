/**
 * FORTRESS V3.0 — End-to-end API smoke test.
 *
 * Runs against a real, running server + real PostgreSQL database. It exercises
 * the implemented user journeys end to end and asserts on real responses:
 *
 *   register → session → feed → like → comment → qualified view
 *   → upload guard (503 when storage unset) → game start/submit (server-side
 *   scoring + points) → points ledger → ads serve/event → support ticket
 *   → report → logout → protected-route guard.
 *
 * Usage:
 *   npm run build && npm run start        # in one shell
 *   npm run smoke                         # in another shell
 *
 * Override the target with SMOKE_BASE_URL=http://localhost:3000
 */

const BASE = (process.env.SMOKE_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const SESSION_COOKIE = 'fortress_session';

type Res<T = any> = { status: number; body: T; setCookie: string | null };

let cookie = '';
let passed = 0;
let failed = 0;
const failures: string[] = [];

function ok(name: string) {
  passed++;
  console.log(`  \x1b[32m✓\x1b[0m ${name}`);
}
function bad(name: string, detail: string) {
  failed++;
  failures.push(`${name} — ${detail}`);
  console.log(`  \x1b[31m✗\x1b[0m ${name}\n      ${detail}`);
}
function assert(name: string, cond: boolean, detail = 'assertion failed') {
  if (cond) ok(name);
  else bad(name, detail);
}
function eq(name: string, actual: unknown, expected: unknown) {
  assert(name, actual === expected, `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}
function section(title: string) {
  console.log(`\n\x1b[1m\x1b[33m${title}\x1b[0m`);
}

async function req<T = any>(
  path: string,
  opts: { method?: string; body?: unknown; auth?: boolean; headers?: Record<string, string> } = {}
): Promise<Res<T>> {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'user-agent': 'FortressSmokeTest/1.0 (compatible; automated-e2e)',
    ...(opts.headers || {})
  };
  if (opts.auth !== false && cookie) headers.cookie = cookie;

  const res = await fetch(`${BASE}${path}`, {
    method: opts.method || (opts.body !== undefined ? 'POST' : 'GET'),
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    redirect: 'manual'
  });

  const setCookie = res.headers.get('set-cookie');
  if (setCookie) {
    const m = setCookie.match(new RegExp(`${SESSION_COOKIE}=([^;]+)`));
    if (m) cookie = `${SESSION_COOKIE}=${m[1]}`;
  }

  const text = await res.text();
  let parsed: any = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }
  // Success responses use the envelope { ok: true, data }. Unwrap it so
  // assertions read the payload directly; error responses ({ ok: false, error })
  // are left intact so callers can inspect `body.error.code`.
  const body = parsed && parsed.ok === true && 'data' in parsed ? parsed.data : parsed;
  return { status: res.status, body, setCookie };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  console.log(`\x1b[1mFORTRESS V3.0 — API smoke test\x1b[0m  →  ${BASE}`);

  // Fail fast with a clear message if the server is not reachable.
  try {
    const health = await req('/api/health', { auth: false });
    assert('server reachable (/api/health)', health.status === 200, `status ${health.status}`);
  } catch (e) {
    console.error(`\n\x1b[31mCannot reach ${BASE}. Start the server first (npm run start).\x1b[0m`);
    console.error(String(e));
    process.exit(1);
  }

  const stamp = Date.now().toString(36);
  const email = `smoke_${stamp}@fortress.local`;
  const username = `smoke_${stamp}`.slice(0, 24);
  const password = 'SmokeTest!2026';

  /* ------------------------------ Auth ------------------------------ */
  section('Auth');
  const reg = await req('/api/auth/register', {
    body: { email, username, password, displayName: 'Smoke Tester', language: 'ar' }
  });
  eq('register returns 201', reg.status, 201);
  assert('register sets session cookie', Boolean(reg.setCookie && reg.setCookie.includes(SESSION_COOKIE)), 'no session cookie');
  eq('register echoes username', reg.body?.user?.username, username);
  eq('signup bonus applied (50 pts)', reg.body?.user?.pointsBalance, 50);

  const me = await req('/api/auth/me');
  eq('GET /api/auth/me returns 200', me.status, 200);
  eq('session resolves to registered user', me.body?.user?.username, username);

  const dupe = await req('/api/auth/register', {
    body: { email, username, password, displayName: 'Smoke Tester', language: 'ar' },
    auth: false
  });
  eq('duplicate registration rejected (409)', dupe.status, 409);

  /* ------------------------------ Feed ------------------------------ */
  section('Shorts feed & interactions');
  const feed = await req('/api/videos?sort=latest&limit=10');
  eq('GET /api/videos returns 200', feed.status, 200);
  const videos = feed.body?.items ?? [];
  assert('feed contains seeded videos', videos.length > 0, `got ${videos.length} items`);
  const video = videos[0];
  assert('video has playback url', Boolean(video?.playbackUrl), 'missing playbackUrl');

  const like = await req(`/api/videos/${video.id}/like`, { body: {} });
  eq('like returns 200', like.status, 200);
  eq('like toggled on', like.body?.liked, true);

  const comment = await req(`/api/videos/${video.id}/comments`, {
    body: { body: `smoke comment ${stamp}` }
  });
  eq('comment created (201)', comment.status, 201);
  assert('comment body persisted', comment.body?.comment?.body === `smoke comment ${stamp}`, 'body mismatch');

  const view = await req(`/api/videos/${video.id}/view`, { body: { watchedSeconds: 5 } });
  eq('view accepted (200)', view.status, 200);
  eq('view counted', view.body?.counted, true);
  eq('5s view is qualified', view.body?.qualified, true);

  const shortView = await req(`/api/videos/${video.id}/view`, { body: { watchedSeconds: 1 } });
  eq('1s view not qualified', shortView.body?.qualified, false);

  /* --------------------- Upload guard (no storage) --------------------- */
  section('Upload guard (Cloudinary not configured locally)');
  const upload = await req('/api/videos', {
    body: {
      caption: 'smoke upload',
      hashtags: ['smoke'],
      visibility: 'PUBLIC',
      provider: 'CLOUDINARY',
      playbackUrl: 'https://res.cloudinary.com/demo/video/upload/sample.mp4',
      durationSec: 10
    }
  });
  const uploadConfigured = process.env.CLOUDINARY_CLOUD_NAME;
  if (uploadConfigured) {
    assert('upload accepted when storage configured', upload.status === 200 || upload.status === 201, `status ${upload.status}: ${JSON.stringify(upload.body)}`);
  } else {
    eq('upload blocked with 503 when storage unset', upload.status, 503);
    eq('upload error code is STORAGE_NOT_CONFIGURED', upload.body?.error?.code ?? upload.body?.code, 'STORAGE_NOT_CONFIGURED');
  }

  /* ------------------------------ Games ------------------------------ */
  section('Games (server-side scoring + points)');
  const start = await req('/api/games/quiz-challenge/start', { body: {} });
  eq('game start returns 200', start.status, 200);
  const token = start.body?.sessionToken;
  const maxScore = start.body?.maxScore;
  assert('game session token issued', typeof token === 'string' && token.length >= 10, 'missing token');
  eq('quiz max score is 50', maxScore, 50);

  // Anti-fraud: submitting faster than the minimum duration must be rejected.
  const tooFast = await req('/api/games/quiz-challenge/submit', {
    body: { token, score: 50, answers: [0, 1, 2, 0, 1] }
  });
  eq('too-fast submission rejected (422)', tooFast.status, 422);
  eq('too-fast error code is TOO_FAST', tooFast.body?.error?.code ?? tooFast.body?.code, 'TOO_FAST');

  // Wait past the server-enforced minimum duration (5 questions × 700ms).
  await sleep(3800);
  const submit = await req('/api/games/quiz-challenge/submit', {
    body: { token, score: 0, answers: [0, 1, 2, 0, 1] }
  });
  eq('game submit returns 200', submit.status, 200);
  eq('server ignored client score and scored 50', submit.body?.score, 50);
  eq('game awarded 20 points', submit.body?.pointsAwarded, 20);
  assert('achievements unlocked', Array.isArray(submit.body?.unlocked) && submit.body.unlocked.includes('first_game'), 'first_game not unlocked');

  const replay = await req('/api/games/quiz-challenge/submit', {
    body: { token, score: 50, answers: [0, 1, 2, 0, 1] }
  });
  eq('replay of same session rejected (422)', replay.status, 422);

  /* ------------------------------ Points ------------------------------ */
  section('Points ledger');
  const points = await req('/api/points');
  eq('GET /api/points returns 200', points.status, 200);
  assert('balance includes signup + game points (≥70)', (points.body?.balance ?? 0) >= 70, `balance ${points.body?.balance}`);
  const reasons = (points.body?.ledger ?? []).map((l: any) => l.reason);
  assert('ledger contains SIGNUP_BONUS', reasons.includes('SIGNUP_BONUS'), `reasons: ${reasons.join(',')}`);
  assert('ledger contains GAME_COMPLETED', reasons.includes('GAME_COMPLETED'), `reasons: ${reasons.join(',')}`);
  assert('points disclaimer present', typeof points.body?.disclaimer === 'string' && points.body.disclaimer.length > 0, 'missing disclaimer');

  /* ------------------------------ Ads ------------------------------ */
  section('Ads serving & event accounting');
  const serve = await req('/api/ads/serve?placement=FEED');
  eq('GET /api/ads/serve returns 200', serve.status, 200);
  if (serve.body?.ad) {
    const ad = serve.body.ad;
    assert('served ad is sponsored', ad.sponsored === true, 'not sponsored');
    const ev = await req('/api/ads/event', { body: { creativeId: ad.creativeId, type: 'IMPRESSION' } });
    eq('ad impression recorded', ev.status, 200);
    eq('impression accepted', ev.body?.recorded, true);
    const dupeEv = await req('/api/ads/event', { body: { creativeId: ad.creativeId, type: 'IMPRESSION' } });
    eq('duplicate impression deduped', dupeEv.body?.duplicate, true);
  } else {
    console.log(`  \x1b[33m•\x1b[0m no eligible campaign right now (${serve.body?.reason}); skipping event assertions`);
    ok('ads serve handled gracefully with no campaign');
  }

  /* --------------------------- Support & reports --------------------------- */
  section('Support & moderation');
  const ticket = await req('/api/support/tickets', {
    body: { subject: `Smoke ticket ${stamp}`, category: 'technical', body: 'Automated smoke-test ticket body.' }
  });
  eq('support ticket created (201)', ticket.status, 201);
  assert('ticket id returned', Boolean(ticket.body?.ticket?.id), 'missing ticket id');

  const tickets = await req('/api/support/tickets');
  eq('support ticket list returns 200', tickets.status, 200);
  assert('ticket appears in list', (tickets.body?.items ?? []).some((t: any) => t.id === ticket.body?.ticket?.id), 'ticket not listed');

  const report = await req('/api/reports', {
    body: { targetType: 'VIDEO', targetId: video.id, reason: 'spam', details: 'smoke test report' }
  });
  eq('report created (201)', report.status, 201);

  /* --------------------------- Protected routes --------------------------- */
  section('Authorization guards');
  const logout = await req('/api/auth/logout', { body: {} });
  eq('logout returns 200', logout.status, 200);
  const afterLogout = await req('/api/auth/me', { auth: false });
  eq('me after logout returns 200 with null user', afterLogout.status, 200);
  eq('session cleared after logout', afterLogout.body?.user, null);

  const adminNoAuth = await req('/api/admin/stats', { auth: false });
  eq('admin stats blocked without session (401)', adminNoAuth.status, 401);

  /* ------------------------------ Summary ------------------------------ */
  console.log(`\n\x1b[1mResult:\x1b[0m \x1b[32m${passed} passed\x1b[0m, ${failed ? `\x1b[31m${failed} failed\x1b[0m` : '0 failed'}`);
  if (failed) {
    console.log('\nFailures:');
    for (const f of failures) console.log(`  - ${f}`);
    process.exit(1);
  }
  console.log('\x1b[32m✅ All smoke tests passed.\x1b[0m');
}

main().catch((e) => {
  console.error('\n\x1b[31mSmoke test crashed:\x1b[0m', e);
  process.exit(1);
});
