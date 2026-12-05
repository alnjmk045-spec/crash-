/**
 * Password strength at the point of change.
 *
 * This does not raise the minimum for anyone: the existing rule (8 characters)
 * stays. It refuses the passwords that make a minimum meaningless — the usual
 * list, one repeated character, straight runs, and the member's own handle or
 * email — and it tells the person why, in both languages.
 *
 * Pure functions only, so the rule is testable without a database.
 */

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

/**
 * The passwords an attacker tries first. Kept short and lowercase on purpose:
 * this is a rejection list, not a dictionary.
 */
export const COMMON_PASSWORDS: readonly string[] = [
  'password', 'password1', 'password123', 'passw0rd', 'p@ssw0rd', 'pass1234',
  '12345678', '123456789', '1234567890', '12345678910', '01234567', '11111111',
  '00000000', '87654321', '12341234', '123123123', '11223344', '12121212',
  'qwertyui', 'qwerty123', 'qwertyuiop', 'qwerty12', 'asdfghjk', 'asdf1234',
  'zxcvbnm1', '1q2w3e4r', '1qaz2wsx', 'zaq12wsx', 'qazwsxedc',
  'iloveyou', 'iloveyou1', 'letmein1', 'welcome1', 'welcome123', 'admin123',
  'administrator', 'root1234', 'toor1234', 'changeme', 'changeme1', 'secret123',
  'sunshine', 'princess', 'football', 'baseball', 'superman', 'batman123',
  'trustno1', 'master123', 'shadow123', 'michael1', 'jennifer', 'computer',
  'internet', 'samsung1', 'iphone123', 'android1', 'fortress', 'fortress1',
  'fortress123', 'kemo1234', 'kareem123', 'egypt123', 'cairo123', 'masr1234',
  'ahmed123', 'mohamed1', 'mohamed123', 'mahmoud1', 'mustafa1', 'hassan12',
  'football1', 'barcelona1', 'realmadrid', 'liverpool', 'manchester',
  'whatever1', 'nothing1', 'trustme1', 'letmein123', 'hello123', 'hello1234',
  'test1234', 'testtest', 'demo1234', 'guest123', 'user1234', 'login123',
  'abc12345', 'abcd1234', 'a1b2c3d4', 'aaaa1111', 'qqqq1111', 'zzzz1111'
];

export type PasswordProblem =
  | 'TOO_SHORT'
  | 'TOO_LONG'
  | 'COMMON'
  | 'REPEATED'
  | 'SEQUENTIAL'
  | 'CONTAINS_IDENTITY';

export type PasswordCheck = {
  ok: boolean;
  problems: PasswordProblem[];
  /** 0-4, for the strength bar. 0 only when a hard rule fails. */
  score: number;
};

const SEQUENCES = ['abcdefghijklmnopqrstuvwxyz', '01234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

function isSequential(lower: string): boolean {
  if (lower.length < 6) return false;
  for (const seq of SEQUENCES) {
    for (let i = 0; i + 5 < seq.length; i += 1) {
      const run = seq.slice(i, i + 6);
      const reversed = run.split('').reverse().join('');
      if (lower.includes(run) || lower.includes(reversed)) return true;
    }
  }
  return false;
}

function isRepeated(lower: string): boolean {
  return /^(.)\1+$/.test(lower);
}

/**
 * @param identity Optional handle and email local-part, so "kareem123" is refused
 *                 for Kareem rather than only if it happens to be on the list.
 */
export function checkPassword(password: string, identity?: { username?: string | null; email?: string | null }): PasswordCheck {
  const problems: PasswordProblem[] = [];
  const value = typeof password === 'string' ? password : '';
  const lower = value.toLowerCase();

  if (value.length < MIN_PASSWORD_LENGTH) problems.push('TOO_SHORT');
  if (value.length > MAX_PASSWORD_LENGTH) problems.push('TOO_LONG');

  const stripped = lower.replace(/[^a-z0-9]/g, '');
  if (COMMON_PASSWORDS.includes(lower) || (stripped.length >= 6 && COMMON_PASSWORDS.includes(stripped))) {
    problems.push('COMMON');
  }
  if (isRepeated(lower)) problems.push('REPEATED');
  if (isSequential(lower)) problems.push('SEQUENTIAL');

  const handle = (identity?.username || '').toLowerCase();
  const local = (identity?.email || '').toLowerCase().split('@')[0] || '';
  for (const part of [handle, local]) {
    if (part.length >= 3 && lower.includes(part)) {
      problems.push('CONTAINS_IDENTITY');
      break;
    }
  }

  const score = scorePassword(value, problems);
  return { ok: problems.length === 0, problems, score };
}

export function scorePassword(password: string, problems: PasswordProblem[] = []): number {
  if (problems.length > 0) return 0;
  let score = 0;
  if (password.length >= MIN_PASSWORD_LENGTH) score += 1;
  if (password.length >= 12) score += 1;
  if (password.length >= 16) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;
  return Math.min(4, score);
}

/** The one-line reason shown under the field, in both languages. */
export function passwordProblemMessage(problem: PasswordProblem, lang: 'ar' | 'en'): string {
  const messages: Record<PasswordProblem, { ar: string; en: string }> = {
    TOO_SHORT: { ar: `كلمة المرور لازم ${MIN_PASSWORD_LENGTH} حروف على الأقل.`, en: `Use at least ${MIN_PASSWORD_LENGTH} characters.` },
    TOO_LONG: { ar: 'كلمة المرور طويلة أوي.', en: 'That password is too long.' },
    COMMON: { ar: 'كلمة المرور دي من أشهر الكلمات المسروقة. اختار حاجة تانية.', en: 'That password is on the most-tried list. Pick another one.' },
    REPEATED: { ar: 'حرف واحد مكرر مش كلمة مرور.', en: 'One repeated character is not a password.' },
    SEQUENTIAL: { ar: 'متسلسلة زي 123456 أو qwerty — سهلة التخمين.', en: 'Straight runs like 123456 or qwerty are guessed first.' },
    CONTAINS_IDENTITY: { ar: 'متضيفش اسم المستخدم أو بريدك جوه كلمة المرور.', en: 'Do not put your handle or email inside the password.' }
  };
  return messages[problem][lang];
}
