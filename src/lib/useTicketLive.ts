'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client';
import { sfx, soundEnabled, setSoundEnabled } from '@/lib/sfx';

type Msg = { id: string; isStaff: boolean };

/**
 * Keeps an open support ticket fresh: polls every 2.5s, reports whether the other side is
 * typing, plays a soft ping on a new incoming message (unless muted), and lets the caller
 * tell the server "I am typing" (throttled to once per 3s).
 */
export function useTicketLive<T extends { id: string; messages: Msg[] }>(
  ticketId: string | null,
  mineIsStaff: boolean,
  onTicket: (t: T) => void
) {
  const [otherTyping, setOtherTyping] = useState(false);
  const [sound, setSound] = useState(true);
  const lastIncoming = useRef<string | null>(null);
  const lastSent = useRef(0);
  const cb = useRef(onTicket);
  cb.current = onTicket;

  useEffect(() => setSound(soundEnabled()), []);

  useEffect(() => {
    lastIncoming.current = null;
    setOtherTyping(false);
    if (!ticketId) return;
    let stop = false;
    const tick = async () => {
      try {
        const r = await api<{ ticket: T; otherTyping: boolean }>(`/api/support/tickets/${ticketId}`);
        if (stop) return;
        const incoming = [...r.ticket.messages].reverse().find((m) => m.isStaff !== mineIsStaff)?.id ?? '';
        if (lastIncoming.current !== null && incoming && incoming !== lastIncoming.current) sfx.message();
        lastIncoming.current = incoming;
        setOtherTyping(r.otherTyping);
        cb.current(r.ticket);
      } catch {
        /* offline: try again next tick */
      }
    };
    const t = window.setInterval(() => void tick(), 2500);
    return () => {
      stop = true;
      window.clearInterval(t);
    };
  }, [ticketId, mineIsStaff]);

  const notifyTyping = useCallback(() => {
    const now = Date.now();
    if (!ticketId || now - lastSent.current < 3000) return;
    lastSent.current = now;
    void api(`/api/support/tickets/${ticketId}/typing`, { method: 'POST', json: {} }).catch(() => null);
  }, [ticketId]);

  const toggleSound = useCallback(() => {
    setSoundEnabled(!sound);
    setSound(!sound);
  }, [sound]);

  return { otherTyping, notifyTyping, sound, toggleSound };
}
