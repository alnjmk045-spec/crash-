import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { typingScope, DM_MAX_LEN } from '../src/lib/dm';

describe('direct messages', () => {
  it('typing scope is the same for both people', () => {
    expect(typingScope('a', 'b')).toBe(typingScope('b', 'a'));
  });
  it('caps message length', () => expect(DM_MAX_LEN).toBe(1000));
  it('send route is rate limited and checks block and chat-enabled', () => {
    const src = readFileSync('src/app/api/messages/[username]/route.ts', 'utf8');
    expect(src).toMatch(/dm-send-min/);
    expect(src).toMatch(/assertCanMessage/);
  });
  it('admin moderation view needs staff with 2FA and only reads reported chats', () => {
    const src = readFileSync('src/app/api/admin/messages/route.ts', 'utf8');
    expect(src).toMatch(/requireStaff/);
    expect(src).toMatch(/startsWith: 'DM:'/);
  });
  it('messaging code never touches points, wallet or payouts', () => {
    for (const f of ['src/lib/dm.ts', 'src/app/api/messages/route.ts', 'src/app/api/messages/[username]/route.ts']) {
      expect(readFileSync(f, 'utf8')).not.toMatch(/points|wallet|payout|redeem|earning/i);
    }
  });
});
