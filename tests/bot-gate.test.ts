import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { ACCOUNT_FREE_CALLBACKS, ACCOUNT_FREE_COMMANDS, callbackNeedsAccount, commandNeedsAccount } from '../src/lib/bot-gate';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');

describe('bot gate: who needs an account', () => {
  it('lets everyone reach signup, linking, help and hiring', () => {
    for (const cmd of ['/start', '/menu', '/help', '/id', '/link', '/register', '/jobs', '/careers', '/cancel']) {
      expect(commandNeedsAccount(cmd)).toBe(false);
    }
    for (const data of ['reg:s', 'reg:x', 'job:l', 'job:d1', 'menu:home', 'menu:link', 'menu:help']) {
      expect(callbackNeedsAccount(data)).toBe(false);
    }
  });

  it('gates the player features', () => {
    for (const cmd of ['/balance', '/daily', '/wallet', '/casino', '/games', '/top', '/invite', '/rewards', '/vip', '/shift', '/credit']) {
      expect(commandNeedsAccount(cmd)).toBe(true);
    }
    for (const data of ['menu:balance', 'menu:daily', 'menu:wallet', 'menu:casino', 'menu:redeem', 'owner:stats']) {
      expect(callbackNeedsAccount(data)).toBe(true);
    }
  });

  it('keeps the open lists small and explicit', () => {
    expect([...ACCOUNT_FREE_COMMANDS]).toEqual(['/start', '/menu', '/help', '/id', '/link', '/register', '/jobs', '/careers', '/cancel']);
    expect([...ACCOUNT_FREE_CALLBACKS]).toEqual(['menu:home', 'menu:link', 'menu:help']);
  });
});

describe('bot registration safety', () => {
  const bot = src('lib/register-bot.ts');

  it('never keeps a typed password in the session, only its hash', () => {
    expect(bot).toContain('pwHash');
    expect(bot).toMatch(/hashPassword\(/);
    // No plaintext password field is written into the session data.
    expect(bot).not.toMatch(/password\s*:\s*(text|value)/);
  });

  it('deletes the password message as soon as it is read', () => {
    expect(bot).toContain('deleteTelegramMessage(chatId, messageId)');
    expect(bot).toMatch(/isPassword[\s\S]{0,120}deleteTelegramMessage/);
  });

  it('uses the same field rules and hashing as web signup', () => {
    expect(bot).toContain("registerSchema.shape.email.safeParse");
    expect(bot).toContain("registerSchema.shape.password.safeParse");
    expect(bot).toContain('usernameSchema.safeParse');
    expect(bot).toContain("from './auth'");
  });

  it('uses the same signup bonus award path as web signup, and nothing else', () => {
    expect(bot).toContain('POINTS_RULES.SIGNUP_BONUS');
    expect(bot).toContain("reason: 'SIGNUP_BONUS'");
    expect(bot).toContain('idempotencyKey: `signup:${user.id}`');
    expect(bot).not.toContain('withdraw');
    expect(bot).not.toContain('casino');
    expect(bot).not.toContain('/api/points/redeem');
  });

  it('respects the registration switch and rate limits', () => {
    expect(bot).toContain('registrationOpen');
    expect(bot).toContain('bot-register-start:');
    expect(bot).toContain('bot-register-pw:');
    expect(bot).toContain('bot-register-create:');
  });
});

describe('webhook wiring', () => {
  const hook = src('app/api/telegram/webhook/route.ts');

  it('handles reg callbacks and guided answers', () => {
    expect(hook).toContain("data.startsWith('reg:')");
    expect(hook).toContain('handleRegisterCallback');
    expect(hook).toContain('handleRegisterText');
  });

  it('shows an unlinked visitor only the buttons that work without an account', () => {
    expect(hook).toContain('guestHomeScreen');
    expect(hook.match(/guestHomeScreen\(/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
  });

  it('gates player commands and buttons for unlinked users, owner bypassed', () => {
    expect(hook).toMatch(/!owner && commandNeedsAccount\(cmd\)/);
    expect(hook).toMatch(/!owner && callbackNeedsAccount\(data\)/);
    expect(hook).toContain('registerPromptScreen()');
  });
});
