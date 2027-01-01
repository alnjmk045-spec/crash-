import { CASINO_LIMITS } from '@/lib/casino';
import { CasinoClient } from '@/components/casino/CasinoClient';
import ThemedSlotClient from '@/components/casino/ThemedSlotClient';
import { OriginalsClient } from '@/components/casino/OriginalsClient';
import { ArcadeClient } from '@/components/casino/ArcadeClient';
import LiveCrashClient from '@/components/casino/LiveCrashClient';
import type { GameEntry } from '@/lib/games/registry';
import type { Lang } from '@/lib/i18n';

/** The arcade games, each with its own board in ArcadeClient. */
export const ARCADE_BOARDS = new Set(['COIN_FLIP', 'ANDAR_BAHAR', 'TEEN_PATTI', 'SCRATCH', 'COLOR_PREDICTION', 'AVIATOR']);

/** Games that already have a bespoke board inside CasinoClient. */
export const CLASSIC_BOARDS = new Set(['slots', 'european-roulette', 'blackjack', 'crash', 'plinko', 'dice']);

type Props = {
  game: GameEntry;
  lang: Lang;
  chips: number;
  seedHash: string;
  clientSeed: string;
  v5?: boolean;
};

/**
 * The board itself, with no frame around it.
 *
 * Both the old casino page and the v5 game screen render this, so a game looks
 * and settles the same wherever it is opened. Nothing here decides an outcome.
 */
export function GameBoard({ game, lang, chips, seedHash, clientSeed, v5 }: Props) {
  if (game.slug === 'crash') {
    return <LiveCrashClient initialBalance={chips} minBet={CASINO_LIMITS.minBet} maxBet={CASINO_LIMITS.maxBet} lang={lang} />;
  }
  if (game.casinoKind && ARCADE_BOARDS.has(game.casinoKind)) {
    return (
      <ArcadeClient
        game={game}
        initialBalance={chips}
        limits={CASINO_LIMITS}
        seedHash={seedHash}
        clientSeed={clientSeed}
        lang={lang}
        v5={v5}
      />
    );
  }
  if (game.casinoKind === 'OLYMPUS' || game.casinoKind === 'CRYSTAL') {
    return (
      <ThemedSlotClient
        kind={game.casinoKind}
        initialBalance={chips}
        limits={CASINO_LIMITS}
        seedHash={seedHash}
        clientSeed={clientSeed}
        lang={lang}
      />
    );
  }
  if (CLASSIC_BOARDS.has(game.slug)) {
    return (
      <CasinoClient
        game={game.casinoKind ?? 'SLOTS'}
        initialBalance={chips}
        limits={CASINO_LIMITS}
        seedHash={seedHash}
        clientSeed={clientSeed}
        lang={lang}
      />
    );
  }
  return (
    <OriginalsClient
      game={game}
      initialBalance={chips}
      limits={CASINO_LIMITS}
      seedHash={seedHash}
      clientSeed={clientSeed}
      lang={lang}
    />
  );
}
