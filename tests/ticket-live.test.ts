import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

describe('support chat live features', () => {
  it('typing route is limited to the ticket owner or support staff and rate limited', () => {
    const src = readFileSync('src/app/api/support/tickets/[id]/typing/route.ts', 'utf8');
    expect(src).toMatch(/ticket\.userId !== user\.id && !isStaff/);
    expect(src).toMatch(/checkRateLimit/);
  });
  it('ticket messages are rate limited', () => {
    expect(readFileSync('src/app/api/support/tickets/[id]/route.ts', 'utf8')).toMatch(/ticket-msg/);
  });
});
