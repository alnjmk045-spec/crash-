/**
 * One glyph per game family, drawn as SVG rather than an emoji so every card
 * has a face on every device. Emoji fonts are missing in plenty of WebViews,
 * which turns a catalogue of forty games into forty empty boxes.
 */
const PATHS: Record<string, string> = {
  QUIZ: 'M9 9a3 3 0 1 1 5 2.2c-.8.6-1.5 1.1-1.5 2.3M12 17h.01',
  TRIVIA: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 13h.01M9.5 9a2.5 2.5 0 1 1 4 2c-.9.7-1.5 1.2-1.5 2.5',
  MEMORY: 'M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z',
  REACTION: 'M13 2 4 14h6l-1 8 9-12h-6l1-8Z',
  PUZZLE: 'M10 3h4v3a2 2 0 1 0 4 0V3h3v7h-3a2 2 0 1 0 0 4h3v7h-7v-3a2 2 0 1 0-4 0v3H3v-7h3a2 2 0 1 0 0-4H3V3h7Z',
  DAILY_CHALLENGE: 'M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1M7.7 16.3l-2.1 2.1',
  ARCADE: 'M7 8h10a4 4 0 0 1 4 4v3a3 3 0 0 1-3 3 3 3 0 0 1-3-3H9a3 3 0 0 1-3 3 3 3 0 0 1-3-3v-3a4 4 0 0 1 4-4Zm2 3v4m-2-2h4m6-1h.01m2 2h.01'
};

export function GameGlyph({ type, className = 'h-5 w-5' }: { type: string; className?: string }) {
  const path = PATHS[type] || PATHS.ARCADE;
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={path} />
    </svg>
  );
}
