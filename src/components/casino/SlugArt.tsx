import type { ReactNode } from 'react';
import { olympusTile, crystalTile } from './ThemedSlotArt';

/**
 * Hand-drawn SVG artwork per game (no emoji, no network). Black and gold base,
 * one accent colour per game. Pure presentation.
 */
const GOLD = '#f0cd5c';
const GOLD2 = '#b8902a';
const INK = '#0b0b0e';

const ACCENT: Record<string, string> = {
  slots: '#c455f0', olympus: '#4ea8ff', crystal: '#b57bff', 'european-roulette': '#ef4a4a', 'american-roulette': '#e0405f', blackjack: '#f0cd5c',
  baccarat: '#f0a830', 'texas-holdem': '#2fbf84', 'sic-bo': '#38bdf8', keno: '#7c8cff', crash: '#3b82f6',
  plinko: '#d36bff', mines: '#7ddc4a', 'lucky-wheel': '#ff9d2e', 'dice-arena': '#ff5c8a', 'number-challenge': '#2dd4bf',
  chess: '#d6c6a0', checkers: '#ef4a4a', dominoes: '#9fb0c0', sudoku: '#6d8bff', trivia: '#f5b83a',
  'memory-match': '#b36bff', 'reaction-challenge': '#ffd23f', 'puzzle-quest': '#34d6a0'
};

function pip(cx: number, cy: number, r = 3.2, fill = INK) {
  return <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={fill} />;
}

function die(x: number, y: number, s: number, n: number, rot = 0, fill = '#f6efd8') {
  const g = s / 4;
  const spots: Record<number, [number, number][]> = {
    1: [[2, 2]], 2: [[1, 1], [3, 3]], 3: [[1, 1], [2, 2], [3, 3]], 4: [[1, 1], [3, 1], [1, 3], [3, 3]],
    5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]], 6: [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]]
  };
  return (
    <g transform={`rotate(${rot} ${x + s / 2} ${y + s / 2})`} key={`${x}-${y}`}>
      <rect x={x} y={y} width={s} height={s} rx={s * 0.18} fill={fill} stroke={GOLD2} strokeWidth="1.5" />
      {spots[n].map(([a, b]) => pip(x + a * g, y + b * g, s * 0.075))}
    </g>
  );
}

function card(x: number, y: number, w: number, h: number, rank: string, suit: 'h' | 's' | 'd' | 'c', rot = 0) {
  const red = suit === 'h' || suit === 'd';
  const col = red ? '#d8283c' : '#17171c';
  const cx = x + w / 2, cy = y + h / 2;
  const sym =
    suit === 'h' ? <path d="M0 6 C-9 -2 -6 -9 0 -4 C6 -9 9 -2 0 6Z" /> :
    suit === 'd' ? <path d="M0 -8 L6 0 L0 8 L-6 0Z" /> :
    suit === 's' ? <path d="M0 -8 C10 0 7 6 2 4 L3 9 L-3 9 L-2 4 C-7 6 -10 0 0 -8Z" /> :
    <g><circle cx="0" cy="-4" r="3.4" /><circle cx="-4" cy="2" r="3.4" /><circle cx="4" cy="2" r="3.4" /><path d="M-1.5 2 L-2.5 9 L2.5 9 L1.5 2Z" /></g>;
  return (
    <g transform={`rotate(${rot} ${cx} ${cy})`} key={`${x}-${y}-${rank}`}>
      <rect x={x} y={y} width={w} height={h} rx="5" fill="#f8f2df" stroke={GOLD2} strokeWidth="1.4" />
      <text x={x + 6} y={y + 15} fontSize="13" fontWeight="900" fill={col} fontFamily="serif">{rank}</text>
      <g transform={`translate(${cx} ${cy + 3}) scale(${w / 26})`} fill={col}>{sym}</g>
    </g>
  );
}

function wheel(cx: number, cy: number, r: number, n: number, accent: string, opts?: { alt?: boolean }) {
  const wedges: ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 - Math.PI / 2;
    const a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
    const p = (a: number, rr: number) => `${cx + Math.cos(a) * rr} ${cy + Math.sin(a) * rr}`;
    const fill = i === 0 ? '#1f9d55' : opts?.alt ? (i % 2 ? accent : '#f0cd5c') : i % 2 ? accent : '#15151a';
    wedges.push(<path key={i} d={`M${cx} ${cy} L${p(a0, r)} A${r} ${r} 0 0 1 ${p(a1, r)}Z`} fill={fill} stroke={GOLD2} strokeWidth="0.6" />);
  }
  return (
    <g>
      <circle cx={cx} cy={cy} r={r + 5} fill={INK} stroke={GOLD} strokeWidth="2" />
      {wedges}
      <circle cx={cx} cy={cy} r={r * 0.5} fill={INK} stroke={GOLD} strokeWidth="1.5" />
      <circle cx={cx} cy={cy} r={r * 0.2} fill={GOLD} />
    </g>
  );
}

function grid(x: number, y: number, n: number, s: number, gap: number, fn: (i: number, j: number, px: number, py: number) => ReactNode) {
  const out: ReactNode[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) out.push(<g key={`${i}-${j}`}>{fn(i, j, x + j * (s + gap), y + i * (s + gap))}</g>);
  return out;
}

function art(slug: string, a: string): ReactNode {
  switch (slug) {
    case 'olympus':
      return olympusTile();
    case 'crystal':
      return crystalTile();
    case 'slots':
      return (
        <g>
          <rect x="26" y="28" width="148" height="68" rx="10" fill={INK} stroke={GOLD} strokeWidth="2.5" />
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <rect x={34 + i * 46} y="36" width="40" height="52" rx="6" fill="#f8f2df" />
              {i === 0 && <g><circle cx="54" cy="66" r="11" fill="#d8283c" /><path d="M54 55 q6 -10 12 -8" stroke="#2f8f3a" strokeWidth="3" fill="none" /></g>}
              {i === 1 && <text x="100" y="75" fontSize="40" fontWeight="900" fill="#d8283c" textAnchor="middle" fontFamily="serif">7</text>}
              {i === 2 && <g><rect x="146" y="52" width="26" height="8" rx="2" fill="#17171c" /><rect x="146" y="64" width="26" height="8" rx="2" fill={GOLD2} /><rect x="146" y="76" width="26" height="8" rx="2" fill={a} /></g>}
            </g>
          ))}
          <circle cx="184" cy="48" r="5" fill={GOLD} />
          <rect x="182" y="48" width="4" height="30" rx="2" fill={GOLD2} />
        </g>
      );
    case 'european-roulette':
      return <g>{wheel(100, 62, 42, 37, a)}<circle cx="128" cy="40" r="4" fill="#fff" /></g>;
    case 'american-roulette':
      return <g>{wheel(100, 62, 42, 38, a)}<circle cx="70" cy="86" r="4" fill="#fff" /></g>;
    case 'blackjack':
      return <g>{card(48, 24, 62, 88, 'A', 's', -12)}{card(88, 20, 62, 88, 'K', 'h', 10)}</g>;
    case 'baccarat':
      return (
        <g>
          {card(40, 40, 56, 80, '9', 'd', -8)}{card(104, 40, 56, 80, 'K', 'c', 8)}
          <path d="M70 22 L80 34 L100 14 L120 34 L130 22 L126 40 L74 40Z" fill={GOLD} stroke={GOLD2} strokeWidth="1.5" />
        </g>
      );
    case 'texas-holdem':
      return <g>{[['A', 's'], ['K', 'h'], ['Q', 'd'], ['J', 'c'], ['10', 's']].map(([r, s], i) => card(26 + i * 28, 38 - Math.abs(i - 2) * 4, 46, 66, r, s as 'h', (i - 2) * 9))}</g>;
    case 'sic-bo':
      return <g>{die(32, 38, 46, 4, -10)}{die(84, 22, 46, 6, 8)}{die(118, 62, 42, 1, -6)}</g>;
    case 'dice-arena':
      return <g>{die(26, 30, 40, 5, -8)}{die(66, 52, 40, 3, 6)}{die(108, 24, 40, 6, 10)}{die(138, 62, 38, 2, -10)}</g>;
    case 'keno':
      return (
        <g>
          {grid(36, 18, 4, 28, 6, (i, j, x, y) => {
            const hit = (i * 4 + j) % 5 === 1;
            return (<g><circle cx={x + 14} cy={y + 14} r="13" fill={hit ? GOLD : '#16161c'} stroke={hit ? GOLD2 : '#3a3a46'} strokeWidth="1.5" /><text x={x + 14} y={y + 19} fontSize="13" fontWeight="800" textAnchor="middle" fill={hit ? INK : '#9a9aa8'}>{i * 4 + j + 1}</text></g>);
          })}
        </g>
      );
    case 'crash':
      return (
        <g>
          <path d="M20 108 C60 104 90 90 120 62 S160 24 184 16" stroke={a} strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M20 108 C60 104 90 90 120 62 S160 24 184 16 L184 112 L20 112Z" fill={a} opacity="0.15" />
          <g transform="translate(184 16) rotate(-35)"><path d="M0 -14 L8 8 L0 4 L-8 8Z" fill={GOLD} stroke={GOLD2} strokeWidth="1.2" /><circle cx="0" cy="-2" r="2.6" fill={INK} /><path d="M-4 9 L0 20 L4 9Z" fill="#ff7a2e" /></g>
          <text x="26" y="40" fontSize="22" fontWeight="900" fill={GOLD} fontFamily="serif">x2.45</text>
        </g>
      );
    case 'plinko':
      return (
        <g>
          {[0, 1, 2, 3, 4, 5].flatMap((r) => Array.from({ length: r + 2 }, (_, c) => <circle key={`${r}-${c}`} cx={100 + (c - (r + 1) / 2) * 20} cy={22 + r * 14} r="2.8" fill={GOLD} />))}
          <circle cx="108" cy="12" r="6" fill={a} stroke="#fff" strokeWidth="1.2" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} x={36 + i * 20} y="106" width="17" height="12" rx="3" fill={i === 3 ? GOLD : '#222230'} stroke={GOLD2} strokeWidth="0.8" />)}
        </g>
      );
    case 'mines':
      return (
        <g>
          {grid(40, 14, 5, 22, 4, (i, j, x, y) => (
            <g>
              <rect x={x} y={y} width="22" height="22" rx="4" fill="#17171d" stroke={GOLD2} strokeWidth="0.9" />
              {(i * 5 + j) % 7 === 2 && <path d={`M${x + 11} ${y + 4} L${x + 18} ${y + 11} L${x + 11} ${y + 18} L${x + 4} ${y + 11}Z`} fill="#58e0ff" stroke="#fff" strokeWidth="0.8" />}
              {i === 3 && j === 3 && <g><circle cx={x + 11} cy={y + 13} r="7" fill="#222" stroke="#888" /><path d={`M${x + 11} ${y + 6} L${x + 14} ${y + 2}`} stroke={GOLD} strokeWidth="2" /></g>}
            </g>
          ))}
        </g>
      );
    case 'lucky-wheel':
      return (
        <g>
          {wheel(100, 66, 44, 12, a, { alt: true })}
          <path d="M100 8 L108 26 L92 26Z" fill="#ef4a4a" stroke="#fff" strokeWidth="1.5" />
        </g>
      );
    case 'number-challenge':
      return (
        <g>
          <rect x="36" y="28" width="58" height="72" rx="10" fill={INK} stroke={GOLD} strokeWidth="2.5" />
          <rect x="106" y="28" width="58" height="72" rx="10" fill={INK} stroke={a} strokeWidth="2.5" />
          <text x="65" y="82" fontSize="52" fontWeight="900" fill={GOLD} textAnchor="middle" fontFamily="serif">1</text>
          <text x="135" y="82" fontSize="52" fontWeight="900" fill={a} textAnchor="middle" fontFamily="serif">0</text>
        </g>
      );
    case 'chess':
      return (
        <g>
          {grid(52, 12, 6, 16, 0, (i, j, x, y) => <rect x={x} y={y} width="16" height="16" fill={(i + j) % 2 ? '#2a2a33' : '#cdbf9a'} opacity="0.55" />)}
          <g transform="translate(100 64)">
            <path d="M-22 40 L22 40 L18 30 L-18 30Z" fill={GOLD} stroke={GOLD2} strokeWidth="1.5" />
            <path d="M-14 30 C-14 6 -20 -2 -8 -14 L-14 -26 L-2 -20 L2 -30 L8 -18 C20 -10 20 4 14 30Z" fill="#f2e6c0" stroke={GOLD2} strokeWidth="1.8" />
            <circle cx="4" cy="-8" r="2.4" fill={INK} />
          </g>
        </g>
      );
    case 'checkers':
      return (
        <g>
          {grid(40, 14, 6, 20, 0, (i, j, x, y) => {
            const dark = (i + j) % 2 === 1;
            return (<g><rect x={x} y={y} width="20" height="20" fill={dark ? '#1c1c24' : '#cdbf9a'} opacity={dark ? 1 : 0.5} />{dark && i < 2 && <circle cx={x + 10} cy={y + 10} r="7.5" fill="#d8283c" stroke="#fff" strokeOpacity="0.6" />}{dark && i > 3 && <circle cx={x + 10} cy={y + 10} r="7.5" fill="#f2e6c0" stroke={GOLD2} />}</g>);
          })}
        </g>
      );
    case 'dominoes':
      return (
        <g>
          {[[34, 30, -12, 6, 3], [96, 34, 10, 5, 2]].map(([x, y, rot, p1, p2], k) => (
            <g key={k} transform={`rotate(${rot} ${x + 34} ${y + 30})`}>
              <rect x={x} y={y} width="68" height="60" rx="8" fill="#f8f2df" stroke={GOLD2} strokeWidth="1.6" />
              <line x1={x + 34} y1={y + 6} x2={x + 34} y2={y + 54} stroke={GOLD2} strokeWidth="1.4" />
              {Array.from({ length: p1 }, (_, i) => pip(x + 10 + (i % 2) * 14, y + 14 + Math.floor(i / 2) * 14, 3.2, '#17171c'))}
              {Array.from({ length: p2 }, (_, i) => pip(x + 44 + (i % 2) * 14, y + 18 + Math.floor(i / 2) * 18, 3.2, '#17171c'))}
            </g>
          ))}
        </g>
      );
    case 'sudoku':
      return (
        <g>
          <rect x="46" y="10" width="108" height="108" rx="6" fill="#15151b" stroke={GOLD} strokeWidth="2" />
          {grid(50, 14, 9, 10.6, 1, (i, j, x, y) => ((i * 3 + j * 5) % 4 === 0 ? <text x={x + 5.3} y={y + 9} fontSize="9" fontWeight="800" textAnchor="middle" fill={(i + j) % 3 ? '#9fb4ff' : GOLD}>{((i + j * 2) % 9) + 1}</text> : null))}
          <path d="M82 10 V118 M118 10 V118 M46 46 H154 M46 82 H154" stroke={GOLD2} strokeWidth="1.6" />
        </g>
      );
    case 'trivia':
      return (
        <g>
          <circle cx="100" cy="64" r="48" fill={INK} stroke={GOLD} strokeWidth="3" />
          <text x="100" y="92" fontSize="76" fontWeight="900" textAnchor="middle" fill={GOLD} fontFamily="serif">?</text>
          {[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={100 + Math.cos((i / 6) * Math.PI * 2) * 58} cy={64 + Math.sin((i / 6) * Math.PI * 2) * 58} r="3" fill={a} />)}
        </g>
      );
    case 'memory-match':
      return (
        <g>
          {grid(40, 18, 3, 40, 8, (i, j, x, y) => {
            const open = (i + j) % 3 === 0;
            return open ? (
              <g><rect x={x} y={y} width="40" height="40" rx="6" fill="#f8f2df" stroke={GOLD2} /><path d={`M${x + 20} ${y + 28} C${x + 8} ${y + 18} ${x + 12} ${y + 8} ${x + 20} ${y + 14} C${x + 28} ${y + 8} ${x + 32} ${y + 18} ${x + 20} ${y + 28}Z`} fill="#d8283c" /></g>
            ) : (
              <g><rect x={x} y={y} width="40" height="40" rx="6" fill="#1b1624" stroke={a} strokeWidth="1.4" /><path d={`M${x + 20} ${y + 8} L${x + 32} ${y + 20} L${x + 20} ${y + 32} L${x + 8} ${y + 20}Z`} fill="none" stroke={GOLD} strokeWidth="1.4" /></g>
            );
          }).map((n, i) => <g key={i} transform="translate(8 -2) scale(0.92)">{n}</g>)}
        </g>
      );
    case 'reaction-challenge':
      return (
        <g>
          <circle cx="100" cy="64" r="48" fill={a} opacity="0.15" />
          <circle cx="100" cy="64" r="36" fill="none" stroke={a} strokeWidth="2" strokeDasharray="4 6" />
          <path d="M112 12 L66 72 L96 72 L84 118 L134 52 L102 52Z" fill={GOLD} stroke={GOLD2} strokeWidth="2" strokeLinejoin="round" />
        </g>
      );
    case 'puzzle-quest':
      return (
        <g>
          {grid(46, 8, 4, 26, 3, (i, j, x, y) => {
            const n = i * 4 + j + 1;
            if (n === 16) return null;
            return (<g><rect x={x} y={y} width="26" height="26" rx="5" fill={n % 2 ? '#17171d' : '#1d2a26'} stroke={n % 3 === 0 ? GOLD : a} strokeWidth="1.3" /><text x={x + 13} y={y + 18} fontSize="13" fontWeight="800" textAnchor="middle" fill={GOLD}>{n}</text></g>);
          })}
        </g>
      );
    default:
      return <g><circle cx="100" cy="64" r="40" fill={INK} stroke={GOLD} strokeWidth="3" /><path d="M100 36 L108 56 L128 56 L112 68 L118 88 L100 76 L82 88 L88 68 L72 56 L92 56Z" fill={GOLD} /></g>;
  }
}

export function SlugArt({ slug, className = '' }: { slug: string; className?: string }) {
  const a = ACCENT[slug] ?? GOLD;
  return (
    <svg viewBox="0 0 200 128" style={{ direction: "ltr" }} className={className} role="img" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      <defs>
        <radialGradient id={`bg-${slug}`} cx="50%" cy="40%" r="70%">
          <stop offset="0" stopColor={a} stopOpacity="0.38" />
          <stop offset="1" stopColor="#050506" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="200" height="128" fill="#08080b" />
      <rect width="200" height="128" fill={`url(#bg-${slug})`} />
      <g opacity="0.12" stroke={GOLD} strokeWidth="0.5">
        <path d="M0 32 H200 M0 64 H200 M0 96 H200 M50 0 V128 M100 0 V128 M150 0 V128" />
      </g>
      {art(slug, a)}
    </svg>
  );
}
