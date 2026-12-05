'use client';

import { createContext, useContext } from 'react';
import type { RangeKey } from '@/lib/command/range';

export type StreamState = 'connecting' | 'live' | 'polling' | 'offline';

export type CommandContextValue = {
  range: RangeKey;
  setRange: (r: RangeKey) => void;
  /** Bumped by the live stream so screens know to refetch. */
  tick: number;
  live: boolean;
  setLive: (v: boolean) => void;
  stream: StreamState;
  refresh: () => void;
};

export const CommandContext = createContext<CommandContextValue | null>(null);

export function useCommand(): CommandContextValue {
  const ctx = useContext(CommandContext);
  if (!ctx) throw new Error('useCommand must be used inside the command center shell');
  return ctx;
}
