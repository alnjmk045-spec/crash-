/**
 * Full-bleed art for every game.
 *
 * No bitmaps and no icon-on-gradient: each scene is drawn as layered SVG so it
 * fills its tile edge to edge, scales to any size, and is different for every
 * game. The palette comes from the game's own accent plus a hash of its slug,
 * so two card games do not look like the same picture twice.
 */

type Props = { slug: string; className?: string; wide?: boolean };

function hash(slug: string): number {
  let h = 2166136261;
  for (let i = 0; i < slug.length; i++) {
    h ^= slug.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const GOLD = '#e9c968';
const GOLD_DIM = '#8a6f22';

function Sparkles({ seed, n = 9 }: { seed: number; n?: number }) {
  return (
    <>
      {Array.from({ length: n }).map((_, i) => {
        const a = (seed >>> (i * 2)) % 100;
        const b = (seed >>> (i * 3 + 1)) % 100;
        const r = 0.6 + ((seed >>> i) % 12) / 10;
        return <circle key={i} cx={`${8 + (a % 84)}%`} cy={`${6 + (b % 78)}%`} r={r} fill={GOLD} opacity={0.18 + (i % 5) / 18} />;
      })}
    </>
  );
}

/** Fanned playing cards, used by every table game. */
function CardFan({ seed, x = 50, y = 58, spread = 22 }: { seed: number; x?: number; y?: number; spread?: number }) {
  const suits = ['♠', '♥', '♦', '♣'];
  return (
    <g>
      {[0, 1, 2, 3].map((i) => {
        const rot = -24 + i * 16 + (seed % 7);
        const cx = x + (i - 1.5) * spread;
        const suit = suits[(seed + i) % 4];
        const red = suit === '♥' || suit === '♦';
        return (
          <g key={i} transform={`translate(${cx} ${y}) rotate(${rot})`}>
            <rect x={-16} y={-24} width={32} height={48} rx={4} fill="#f6f1e4" stroke="#c9bda0" strokeWidth={0.8} />
            <text x={0} y={6} textAnchor="middle" fontSize={16} fill={red ? '#b3121f' : '#1b1b22'}>
              {suit}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function ChipStack({ x, y, n = 4 }: { x: number; y: number; n?: number }) {
  return (
    <g>
      {Array.from({ length: n }).map((_, i) => (
        <ellipse
          key={i}
          cx={x}
          cy={y - i * 4}
          rx={13}
          ry={5}
          fill={i % 2 ? '#c8102e' : '#111'}
          stroke={GOLD}
          strokeWidth={0.8}
          opacity={0.95}
        />
      ))}
    </g>
  );
}

function Wheel({ seed, cx = 50, cy = 55, r = 30 }: { seed: number; cx?: number; cy?: number; r?: number }) {
  const colours = ['#c8102e', '#0b0b0f', '#c8102e', '#0f5132', '#c8102e', '#0b0b0f', GOLD_DIM, '#0f5132'];
  return (
    <g>
      <circle cx={`${cx}%`} cy={`${cy}%`} r={`${r}%`} fill="#0a0a0f" stroke={GOLD} strokeWidth={1.4} />
      {Array.from({ length: 16 }).map((_, i) => {
        const a0 = (i / 16) * Math.PI * 2 + (seed % 10) / 20;
        const a1 = ((i + 1) / 16) * Math.PI * 2 + (seed % 10) / 20;
        const rr = r * 0.94;
        const px = (ang: number) => `${cx + Math.cos(ang) * rr}%`;
        const py = (ang: number) => `${cy + Math.sin(ang) * rr}%`;
        return (
          <path
            key={i}
            d={`M ${cx}% ${cy}% L ${px(a0)} ${py(a0)} A ${rr}% ${rr}% 0 0 1 ${px(a1)} ${py(a1)} Z`}
            fill={colours[(i + seed) % colours.length]}
            opacity={0.92}
          />
        );
      })}
      <circle cx={`${cx}%`} cy={`${cy}%`} r={`${r * 0.18}%`} fill={GOLD} />
    </g>
  );
}

function Die({ x, y, rot = 0, size = 26 }: { x: number | string; y: number | string; rot?: number; size?: number }) {
  const pips = [
    [0.5, 0.5],
    [0.28, 0.28],
    [0.72, 0.72]
  ];
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <rect x={-size / 2} y={-size / 2} width={size} height={size} rx={5} fill="#f7f3e8" stroke="#cbbf9c" strokeWidth={0.9} />
      {pips.map(([px, py], i) => (
        <circle key={i} cx={(px - 0.5) * size} cy={(py - 0.5) * size} r={size * 0.08} fill="#12121a" />
      ))}
    </g>
  );
}

function Plane({ x = 62, y = 40 }: { x?: number; y?: number }) {
  return (
    <g transform={`translate(${x}% ${y}%) rotate(-18)`}>
      <path d="M0 0 L34 6 L0 12 L6 6 Z" fill="#f4e7c3" stroke={GOLD} strokeWidth={1} />
      <path d="M8 6 L20 -8 L26 -6 L18 6 Z" fill={GOLD} opacity={0.85} />
      <path d="M8 6 L20 18 L26 16 L18 6 Z" fill={GOLD_DIM} opacity={0.8} />
    </g>
  );
}

export function GameArt({ slug, className, wide }: Props) {
  const seed = hash(slug);

  const base = (
    <>
      <defs>
        <radialGradient id={`glow-${slug}`} cx="50%" cy="18%" r="70%">
          <stop offset="0%" stopColor={GOLD} stopOpacity="0.22" />
          <stop offset="100%" stopColor="#05060a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`scrim-${slug}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="45%" stopColor="#05060a" stopOpacity="0" />
          <stop offset="100%" stopColor="#05060a" stopOpacity="0.92" />
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="#0a0b10" />
      <rect width="100%" height="100%" fill={`url(#glow-${slug})`} />
    </>
  );

  const scrim = <rect width="100%" height="100%" fill={`url(#scrim-${slug})`} />;

  const scene = (() => {
    switch (slug) {
      case 'aviator':
      case 'crash':
        return (
          <>
            <rect width="100%" height="100%" fill="#071427" />
            <circle cx="78%" cy="20%" r="20%" fill="#123055" opacity={0.75} />
            <path d="M0 86% L100% 86%" stroke="#1d3a63" strokeWidth="1" opacity={0.7} />
            <path d="M-8% 96% Q 42% 74% 108% 6%" stroke="#ffd75e" strokeWidth="2.2" fill="none" opacity={0.9} />
            <path d="M-8% 96% Q 42% 74% 108% 6%" stroke="#ffd75e" strokeWidth="6" fill="none" opacity={0.18} />
            <g transform="translate(62 30) rotate(-18) scale(0.95)">
              <path d="M-12 0 L16 -3 L20 0 L16 3 L-12 4 Z" fill="#f6ead0" />
              <path d="M-2 -2 L6 -14 L10 -13 L4 -2 Z" fill={GOLD} />
              <path d="M-2 3 L6 15 L10 14 L4 3 Z" fill={GOLD_DIM} />
              <circle cx="-9" cy="0" r="2.2" fill="#ffd75e" />
            </g>
            <Sparkles seed={seed} n={14} />
          </>
        );
      case 'coin-flip':
        return (
          <>
            <rect width="100%" height="100%" fill="#1a1206" />
            <circle cx="50%" cy="46%" r="30%" fill="#3a2a0a" />
            <circle cx="50%" cy="46%" r="24%" fill="none" stroke={GOLD} strokeWidth="2" />
            <circle cx="50%" cy="46%" r="19%" fill="none" stroke={GOLD_DIM} strokeWidth="1" strokeDasharray="2 3" />
            <text x="50%" y="53%" textAnchor="middle" fontSize="26" fill={GOLD} fontWeight="900">
              ₣
            </text>
            <Sparkles seed={seed} n={12} />
          </>
        );
      case 'scratch-cards':
        return (
          <>
            <rect width="100%" height="100%" fill="#101a10" />
            <g transform="translate(50 58) rotate(-8)">
              <rect x={-34} y={-44} width={68} height={88} rx={8} fill="#0f2a17" stroke={GOLD} strokeWidth="1.4" />
              <rect x={-26} y={-34} width={52} height={34} rx={4} fill="#123c20" />
              {[0, 1, 2].map((i) => (
                <circle key={i} cx={-14 + i * 14} cy={-17} r={5} fill={i === 1 ? GOLD : '#2f6b3f'} />
              ))}
              <rect x={-26} y={6} width={52} height={8} rx={4} fill={GOLD_DIM} opacity={0.7} />
              <rect x={-26} y={20} width={36} height={6} rx={3} fill="#2f6b3f" opacity={0.8} />
            </g>
            <Sparkles seed={seed} n={10} />
          </>
        );
      case 'color-prediction':
        return (
          <>
            <rect width="100%" height="100%" fill="#150a1e" />
            <circle cx="34%" cy="42%" r="17%" fill="#7d1010" opacity={0.85} />
            <circle cx="64%" cy="38%" r="14%" fill="#0d5c2c" opacity={0.85} />
            <circle cx="50%" cy="62%" r="15%" fill="#4c1d95" opacity={0.9} />
            <Sparkles seed={seed} n={11} />
          </>
        );
      case 'keno':
      case 'number-challenge':
      case 'limbo':
        return (
          <>
            <rect width="100%" height="100%" fill="#0b1020" />
            {Array.from({ length: 24 }).map((_, i) => {
              const col = i % 6;
              const row = Math.floor(i / 6);
              const lit = (seed >> i) % 3 === 0;
              return (
                <rect
                  key={i}
                  x={`${10 + col * 14}%`}
                  y={`${16 + row * 18}%`}
                  width="11%"
                  height="14%"
                  rx={3}
                  fill={lit ? GOLD : '#16203a'}
                  opacity={lit ? 0.85 : 0.9}
                />
              );
            })}
            <Sparkles seed={seed} n={7} />
          </>
        );
      case 'dice':
      case 'sic-bo':
      case 'dice-arena':
        return (
          <>
            <rect width="100%" height="100%" fill="#0a1420" />
            <Die x="34%" y="42%" rot={-14} size={34} />
            <Die x="62%" y="52%" rot={12} size={28} />
            <Die x="48%" y="66%" rot={4} size={22} />
            <Sparkles seed={seed} n={8} />
          </>
        );
      case 'lucky-wheel':
      case 'european-roulette':
      case 'american-roulette':
        return (
          <>
            <rect width="100%" height="100%" fill="#150b0b" />
            <Wheel seed={seed} cx={50} cy={52} r={slug === 'lucky-wheel' ? 34 : 30} />
            <Sparkles seed={seed} n={8} />
          </>
        );
      case 'mines':
        return (
          <>
            <rect width="100%" height="100%" fill="#0a1a12" />
            {Array.from({ length: 9 }).map((_, i) => {
              const col = i % 3;
              const row = Math.floor(i / 3);
              const bomb = (seed >> i) % 4 === 0;
              return (
                <g key={i}>
                  <rect x={`${20 + col * 21}%`} y={`${20 + row * 21}%`} width="18%" height="18%" rx={4} fill={bomb ? '#3b0d0d' : '#123726'} stroke={GOLD_DIM} strokeWidth={0.7} />
                  {bomb ? <circle cx={`${29 + col * 21}%`} cy={`${29 + row * 21}%`} r="3.5" fill="#ff6b6b" opacity={0.9} /> : null}
                </g>
              );
            })}
            <Sparkles seed={seed} n={6} />
          </>
        );
      case 'plinko':
        return (
          <>
            <rect width="100%" height="100%" fill="#150f24" />
            {Array.from({ length: 5 }).map((_, row) =>
              Array.from({ length: row + 2 }).map((__, i) => (
                <circle
                  key={`${row}-${i}`}
                  cx={`${50 - (row + 1) * 8 + i * 16}%`}
                  cy={`${26 + row * 13}%`}
                  r={1.8}
                  fill={GOLD}
                  opacity={0.55}
                />
              ))
            )}
            <circle cx="50%" cy="16%" r="4" fill="#ffd75e" />
            <Sparkles seed={seed} n={6} />
          </>
        );
      case 'slots':
      case 'olympus':
      case 'crystal':
        return (
          <>
            <rect width="100%" height="100%" fill="#1a0f22" />
            {[0, 1, 2].map((i) => (
              <g key={i}>
                <rect x={`${18 + i * 22}%`} y="26%" width="18%" height="46%" rx={5} fill="#0c0812" stroke={GOLD_DIM} strokeWidth={1} />
                <text x={`${27 + i * 22}%`} y="52%" textAnchor="middle" fontSize="22" fill={i === 1 ? GOLD : '#c9bda0'} opacity={0.9}>
                  {['7', '♦', '★'][(i + seed) % 3]}
                </text>
              </g>
            ))}
            <Sparkles seed={seed} n={9} />
          </>
        );
      case 'blackjack':
      case 'baccarat':
      case 'texas-holdem':
      case 'teen-patti':
      case 'andar-bahar':
      case 'dragon-tiger':
        return (
          <>
            <rect width="100%" height="100%" fill="#0c1a12" />
            <path d="M0 100% Q 50% 46% 100% 100% Z" fill="#123322" opacity={0.85} />
            <CardFan seed={seed} />
            <ChipStack x={30} y={86} n={3} />
            <ChipStack x={68} y={88} n={4} />
            <Sparkles seed={seed} n={7} />
          </>
        );
      default:
        return (
          <>
            <rect width="100%" height="100%" fill="#0b0d14" />
            <Wheel seed={seed} cx={50} cy={50} r={26} />
            <Sparkles seed={seed} n={8} />
          </>
        );
    }
  })();

  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      {base}
      {/* A wide frame scales the square scene down so the art reads as a picture
          inside the hero instead of a blown-up tile crop. */}
      <g transform={wide ? 'translate(50 50) scale(0.66) translate(-50 -50)' : undefined}>
        {scene}
      </g>
      {scrim}
    </svg>
  );
}
