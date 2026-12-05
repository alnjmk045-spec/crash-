/**
 * Decides whether a successful sign-in deserves a security alert.
 *
 * The rule the owner asked for: alert on a device this account has never used,
 * and alert on a country it has never signed in from even when the browser is
 * familiar. Never alert for a new IP inside a country the account already uses,
 * because phones move between wifi and mobile data all day and an alert that
 * fires every time is an alert people learn to ignore.
 *
 * Pure functions only so the rule can be tested without a database.
 */

export type PriorSession = { userAgent: string | null; country: string | null };

export type SignInReason = 'first-sign-in' | 'known-device' | 'new-device' | 'new-country';

export type SignInAssessment = {
  alert: boolean;
  reason: SignInReason;
  /** Coarse device signature, e.g. "chrome|android". */
  device: string;
};

const BROWSERS: [RegExp, string][] = [
  [/Edg\//, 'edge'],
  [/OPR\//, 'opera'],
  [/SamsungBrowser/, 'samsung'],
  [/Chrome\//, 'chrome'],
  [/Firefox\//, 'firefox'],
  [/Safari\//, 'safari']
];

const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPad|iPod/, 'ios'],
  [/Android/, 'android'],
  [/Mac OS X/, 'macos'],
  [/Windows/, 'windows'],
  [/Linux/, 'linux']
];

/**
 * A coarse fingerprint: browser family plus platform. Deliberately ignores
 * version numbers, because a browser update is not a new device.
 */
export function deviceSignature(userAgent: string | null | undefined): string {
  if (!userAgent) return 'unknown';
  const browser = BROWSERS.find(([re]) => re.test(userAgent))?.[1] ?? 'browser';
  const system = SYSTEMS.find(([re]) => re.test(userAgent))?.[1] ?? 'unknown';
  return `${browser}|${system}`;
}

function normCountry(country: string | null | undefined): string | null {
  const c = (country || '').trim().toUpperCase();
  return c.length === 2 ? c : null;
}

export function classifySignIn(input: {
  priorSessions: PriorSession[];
  userAgent: string | null | undefined;
  country: string | null | undefined;
}): SignInAssessment {
  const device = deviceSignature(input.userAgent);
  const country = normCountry(input.country);
  const prior = input.priorSessions ?? [];

  // A brand-new account (or one with no session history) is not a takeover.
  if (prior.length === 0) return { alert: false, reason: 'first-sign-in', device };

  const knownDevices = new Set(prior.map((s) => deviceSignature(s.userAgent)));
  const knownCountries = new Set(prior.map((s) => normCountry(s.country)).filter((c): c is string => Boolean(c)));

  const newDevice = !knownDevices.has(device);
  // Only a known, different country counts. If we never recorded a country for
  // this account, "new country" would be a guess, so it stays quiet.
  const newCountry = Boolean(country) && knownCountries.size > 0 && !knownCountries.has(country as string);

  if (newCountry && !newDevice) return { alert: true, reason: 'new-country', device };
  if (newDevice) return { alert: true, reason: newCountry ? 'new-country' : 'new-device', device };
  return { alert: false, reason: 'known-device', device };
}

/** Human wording for the alert, in both languages. */
export function signInAlertCopy(reason: SignInReason, device: string, country: string | null) {
  const readableDevice = device.replace('|', ' · ');
  const place = country ? ` (${country})` : '';
  const ar =
    reason === 'new-country'
      ? `دخول من دولة جديدة${place} على حسابك من ${readableDevice}. لو مش انت، غيّر كلمة المرور واقطع الجلسة فورًا.`
      : `دخول من جهاز جديد (${readableDevice}) على حسابك. لو مش انت، غيّر كلمة المرور واقطع الجلسة فورًا.`;
  const en =
    reason === 'new-country'
      ? `A sign-in from a new country${place} on your account, from ${readableDevice}. If this was not you, change your password and cut the session off now.`
      : `A sign-in from a new device (${readableDevice}) on your account. If this was not you, change your password and cut the session off now.`;
  return { ar, en };
}
