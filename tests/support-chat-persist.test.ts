import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

describe('support bubble persistence + staff presence', () => {
  const route = readFileSync('src/app/api/support/tickets/[id]/route.ts', 'utf8');
  const bubble = readFileSync('src/components/Assistant.tsx', 'utf8');

  it('ticket messages carry a kind so system lines can render', () => {
    expect(readFileSync('prisma/schema.prisma', 'utf8')).toMatch(/model TicketMessage \{[\s\S]*kind\s+String\s+@default\("text"\)/);
  });
  it('a staff-joined system line is written on first reply and on taking a ticket', () => {
    expect(route).toMatch(/ensureStaffJoinLine/);
    expect(route).toMatch(/kind: 'system'/);
    expect(route).toMatch(/if \(isStaff\) await ensureStaffJoinLine/);
    expect(route).toMatch(/if \(b\.to === 'me'\) await ensureStaffJoinLine/);
  });
  it('the ticket API exposes staff author names for message labels', () => {
    expect(route).toMatch(/authorName/);
    expect(route).toMatch(/profile:\s*\{ select: \{ displayName: true \} \}/);
  });
  it('the bubble restores the latest ticket conversation and polls it', () => {
    expect(bubble).toMatch(/\/api\/support\/tickets/);
    expect(bubble).toMatch(/loadTicket/);
    expect(bubble).toMatch(/setInterval\(\(\) => loadTicket\(ticketId\), 15000\)/);
  });
  it('inside a ticket the bubble posts to the ticket, not the AI', () => {
    expect(bubble).toMatch(/if \(ticketId && ticketStatus !== 'CLOSED'\)/);
  });
  it('staff or the customer can close the conversation with a system line', () => {
    expect(route).toMatch(/action: z.literal\('close'\)/);
    expect(route).toMatch(/أنهى العميل المحادثة/);
    expect(route).toMatch(/من فريق الدعم المحادثة/);
    expect(route).toMatch(/kind: 'system'/);
    expect(route).toMatch(/notify\(\{ userId: ticket\.userId/);
  });
  it('the bubble can end the chat, then starts fresh with history kept viewable', () => {
    expect(bubble).toMatch(/action: 'close'/);
    expect(bubble).toMatch(/viewHistory/);
    expect(bubble).toMatch(/محادثتك السابقة مغلقة · عرض السجل/);
    expect(bubble).toMatch(/تأكيد الإنهاء/);
  });
  it('system lines render centered and staff bubbles carry the staff name', () => {
    expect(bubble).toMatch(/t\.role === 'system'/);
    expect(bubble).toMatch(/دعم فورتريس<\/p>/);
  });
});

describe('handoff intent detection', () => {
  it('matches Arabic, Egyptian and English "want a human" phrasing', async () => {
    const { wantsHuman } = await import('../src/lib/handoff-intent');
    for (const t of ['عايز أكلم خدمة العملاء', 'ممكن موظف يرد عليا', 'أنا عايز أتكلم مع حد حقيقي', 'عايز أكلم حد', 'customer service please', 'can I talk to a human', 'I want a real person', 'speak to an agent']) {
      expect(wantsHuman(t), t).toBe(true);
    }
    for (const t of ['إزاي أجمع نقاط أسرع؟', 'ما هي الألعاب الموجودة؟', 'how do I earn more points', 'شكرا ليك']) {
      expect(wantsHuman(t), t).toBe(false);
    }
  });
  it('the bubble shows an inline transfer button under the AI answer on intent', () => {
    const bubble = readFileSync('src/components/Assistant.tsx', 'utf8');
    expect(bubble).toMatch(/wantsHuman\(text\)/);
    expect(bubble).toMatch(/cta: wantsHuman/);
    expect(bubble).toMatch(/تحويل لخدمة العملاء/);
    expect(bubble).toMatch(/onClick={escalate}/);
  });
  it('handoff is only via the in-chat button: no header/strip escalate buttons', () => {
    const bubble = readFileSync('src/components/Assistant.tsx', 'utf8');
    expect(bubble).not.toMatch(/محتاج مساعدة بشرية؟/);
    expect(bubble).not.toMatch(/✓ موظف/);
    expect(bubble).not.toMatch(/تحويل إلى موظف خدمة عملاء/);
    // exactly one escalate trigger left: the inline intent button
    expect(bubble.match(/onClick={escalate}/g)).toHaveLength(1);
    // greeting points the user at typing instead of a button
    expect(bubble).toMatch(/اكتب «خدمة العملاء»/);
    // the close button stays
    expect(bubble).toMatch(/تأكيد الإنهاء/);
  });
});
