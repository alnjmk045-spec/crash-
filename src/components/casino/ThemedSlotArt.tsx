import type { ReactNode } from 'react';

/** Original vector symbols for the Olympus and Crystal slots. Pure presentation. */

const G1 = '#f6d56a';
const G2 = '#a8791c';

function Defs({ id, c1, c2 }: { id: string; c1: string; c2: string }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={c1} />
        <stop offset="1" stopColor={c2} />
      </linearGradient>
    </defs>
  );
}

function Gem({ id, c1, c2, shape }: { id: string; c1: string; c2: string; shape: 'oct' | 'tri' | 'drop' | 'sq' }) {
  const path =
    shape === 'oct'
      ? 'M30 8 L62 20 L72 50 L50 86 L10 86 L-12 50 L-2 20 Z'
      : shape === 'tri'
        ? 'M40 6 L76 70 L4 70 Z'
        : shape === 'drop'
          ? 'M40 6 C60 34 72 48 72 62 A32 32 0 0 1 8 62 C8 48 20 34 40 6 Z'
          : 'M14 14 H66 L74 40 L66 74 H14 L6 40 Z';
  return (
    <g transform="translate(0 0)">
      <Defs id={id} c1={c1} c2={c2} />
      <path d={path} transform={shape === 'oct' ? 'translate(10 -2) scale(.92)' : undefined} fill={`url(#${id})`} stroke="#fff" strokeOpacity=".55" strokeWidth="2" />
      <path d="M22 24 L34 16 L30 34 Z" fill="#fff" opacity=".6" />
      <circle cx="58" cy="60" r="4" fill="#fff" opacity=".35" />
    </g>
  );
}

export const OLYMPUS_ART: ReactNode[] = [
  // 0 crown
  <g key="crown">
    <Defs id="oc" c1={G1} c2={G2} />
    <path d="M8 62 L14 24 L30 44 L40 16 L50 44 L66 24 L72 62 Z" fill="url(#oc)" stroke="#fff6c8" strokeWidth="2" />
    <rect x="8" y="62" width="64" height="10" rx="3" fill="url(#oc)" stroke="#fff6c8" strokeWidth="2" />
    <circle cx="40" cy="16" r="4" fill="#ff4f6a" /><circle cx="14" cy="24" r="3" fill="#4fb4ff" /><circle cx="66" cy="24" r="3" fill="#4fb4ff" />
  </g>,
  // 1 chalice
  <g key="chalice">
    <Defs id="och" c1="#f2e3a0" c2="#9a7418" />
    <path d="M14 14 H66 C66 44 54 52 44 54 V64 H56 V72 H24 V64 H36 V54 C26 52 14 44 14 14 Z" fill="url(#och)" stroke="#fff6c8" strokeWidth="2" />
    <path d="M20 24 H60" stroke="#8b1d2c" strokeWidth="5" opacity=".75" />
  </g>,
  // 2 shield
  <g key="shield">
    <Defs id="osh" c1="#7ab8ff" c2="#25478f" />
    <path d="M40 6 L70 16 V42 C70 58 56 68 40 74 C24 68 10 58 10 42 V16 Z" fill="url(#osh)" stroke={G1} strokeWidth="3" />
    <path d="M40 18 L46 34 H34 Z M40 62 L34 46 H46 Z" fill={G1} />
  </g>,
  // 3 helm
  <g key="helm">
    <Defs id="oh" c1="#d7dbe4" c2="#5b6578" />
    <path d="M14 66 V38 C14 22 26 12 40 12 C54 12 66 22 66 38 V66 H54 V46 H26 V66 Z" fill="url(#oh)" stroke={G1} strokeWidth="2.5" />
    <path d="M40 4 C34 8 34 14 40 16 C46 14 46 8 40 4 Z" fill="#d8283c" />
    <rect x="26" y="34" width="28" height="6" rx="2" fill="#12141a" />
  </g>,
  <Gem key="ruby" id="gr" c1="#ff6b7d" c2="#a3112a" shape="sq" />,
  <Gem key="sapphire" id="gs" c1="#6fb7ff" c2="#1a3f9e" shape="drop" />,
  <Gem key="emerald" id="ge" c1="#6af0a8" c2="#0d7a47" shape="tri" />,
  <Gem key="topaz" id="gt" c1="#ffe27a" c2="#c27b0a" shape="sq" />,
  // 8 lightning bolt
  <g key="bolt">
    <Defs id="ob" c1="#fffbd1" c2="#58b4ff" />
    <circle cx="40" cy="40" r="32" fill="#10204a" stroke="#7fd0ff" strokeWidth="3" />
    <path d="M46 8 L22 44 H38 L32 72 L58 34 H42 Z" fill="url(#ob)" stroke="#fff" strokeWidth="1.5" />
  </g>
];

export const CRYSTAL_ART: ReactNode[] = [
  <Gem key="d" id="cd" c1="#e8fbff" c2="#59c7ff" shape="oct" />,
  <Gem key="r" id="cr" c1="#ff6b9a" c2="#a30f4a" shape="sq" />,
  <Gem key="e" id="ce" c1="#6bf2b0" c2="#0a7f4d" shape="tri" />,
  <Gem key="s" id="cs" c1="#74b5ff" c2="#1d3c9f" shape="drop" />,
  <Gem key="a" id="ca" c1="#d59bff" c2="#5f1a9e" shape="oct" />,
  <Gem key="c" id="cc" c1="#ffe27a" c2="#c2720a" shape="sq" />,
  // 6 prism wild
  <g key="p">
    <Defs id="cp" c1="#ffffff" c2="#b894ff" />
    <path d="M40 4 L74 40 L40 76 L6 40 Z" fill="url(#cp)" stroke={G1} strokeWidth="3" />
    <path d="M40 4 L40 76 M6 40 H74" stroke="#7a4cff" strokeOpacity=".5" />
    <text x="40" y="49" textAnchor="middle" fontSize="22" fontWeight="900" fill="#3b1a8f" fontFamily="serif">W</text>
  </g>
];

export function Symbol({ node, size = 56 }: { node: ReactNode; size?: number }) {
  return (
    <svg viewBox="-6 0 92 80" width={size} height={size} aria-hidden="true">
      {node}
    </svg>
  );
}

/** Tile artwork for the lobby (SlugArt). */
export function olympusTile(): ReactNode {
  return (
    <g>
      <rect x="30" y="20" width="140" height="88" rx="10" fill="#0b1230" stroke="#f0cd5c" strokeWidth="2.5" />
      <path d="M52 108 V46 M74 108 V46 M126 108 V46 M148 108 V46" stroke="#e8dcb0" strokeWidth="7" opacity=".5" />
      <path d="M36 44 L100 14 L164 44 Z" fill="#f0cd5c" opacity=".85" />
      <path d="M108 30 L84 70 H100 L92 102 L122 58 H106 Z" fill="#fff6a8" stroke="#7fd0ff" strokeWidth="2" />
    </g>
  );
}
export function crystalTile(): ReactNode {
  return (
    <g>
      <path d="M100 14 L140 52 L100 112 L60 52 Z" fill="#7fd0ff" opacity=".85" stroke="#fff" strokeWidth="2" />
      <path d="M60 52 H140 M100 14 L84 52 L100 112 L116 52 Z" fill="none" stroke="#fff" strokeOpacity=".6" />
      <path d="M40 70 L58 52 L70 88 L50 104 Z" fill="#ff6b9a" stroke="#fff" strokeWidth="1.5" />
      <path d="M160 70 L142 52 L130 88 L150 104 Z" fill="#6bf2b0" stroke="#fff" strokeWidth="1.5" />
    </g>
  );
}
