import type { ReactNode } from 'react';

/**
 * Original vector art for the Olympus Thunder and Crystal Cascade slots.
 * Painted-look characters, glossy faceted symbols. Pure presentation,
 * no external assets, everything drawn here.
 */

function Metal({ id, stops }: { id: string; stops: [string, string][] }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0.35" y2="1">
        {stops.map(([o, c]) => (
          <stop key={o} offset={o} stopColor={c} />
        ))}
      </linearGradient>
    </defs>
  );
}

const GOLD: [string, string][] = [
  ['0', '#fff6c8'],
  ['0.35', '#f6d56a'],
  ['0.7', '#c8991f'],
  ['1', '#7a5210']
];

/** Faceted gem: base gradient, internal facets, bright table, edge light, sparkle. */
function Gem({ id, c1, c2, c3, shape }: { id: string; c1: string; c2: string; c3: string; shape: 'oct' | 'tri' | 'drop' | 'sq' }) {
  const outline =
    shape === 'oct'
      ? 'M34 4 L64 16 L76 44 L54 80 L14 80 L-4 44 L8 16 Z'
      : shape === 'tri'
        ? 'M40 4 L78 72 L2 72 Z'
        : shape === 'drop'
          ? 'M40 4 C60 32 74 46 74 62 A34 34 0 0 1 6 62 C6 46 20 32 40 4 Z'
          : 'M12 12 H68 L78 40 L68 76 H12 L2 40 Z';
  const cx = 40;
  const cy = shape === 'tri' ? 52 : 44;
  return (
    <g>
      <defs>
        <linearGradient id={id} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor={c1} />
          <stop offset="0.55" stopColor={c2} />
          <stop offset="1" stopColor={c3} />
        </linearGradient>
        <radialGradient id={`${id}-h`} cx="0.3" cy="0.22" r="0.55">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={outline} fill={`url(#${id})`} stroke="#ffffff" strokeOpacity="0.65" strokeWidth="2" strokeLinejoin="round" />
      {/* facet lines from the table to the rim */}
      <g stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1.2">
        <path d={`M${cx} ${cy} L${cx - 22} ${cy - 20} M${cx} ${cy} L${cx + 22} ${cy - 18} M${cx} ${cy} L${cx + 24} ${cy + 14} M${cx} ${cy} L${cx - 20} ${cy + 16} M${cx} ${cy} L${cx} ${cy - 26}`} />
      </g>
      {/* bright table facet */}
      <ellipse cx={cx - 4} cy={cy - 10} rx="13" ry="8" fill="#ffffff" opacity="0.32" />
      <path d={outline} fill={`url(#${id}-h)`} />
      {/* bottom inner shadow */}
      <path d={outline} fill="none" stroke="#000000" strokeOpacity="0.3" strokeWidth="4" strokeLinejoin="round" clipPath="none" opacity="0.5" transform="translate(0 1.5) scale(0.97)" />
      {/* sparkle */}
      <path d="M60 12 l2.2 5 5 2.2 -5 2.2 -2.2 5 -2.2 -5 -5 -2.2 5 -2.2 Z" fill="#ffffff" opacity="0.9" />
    </g>
  );
}

export const OLYMPUS_ART: ReactNode[] = [
  // 0 crown
  <g key="crown">
    <Metal id="oc" stops={GOLD} />
    <path d="M6 62 L13 22 L29 42 L40 12 L51 42 L67 22 L74 62 Z" fill="url(#oc)" stroke="#fff2b0" strokeWidth="2" strokeLinejoin="round" />
    <rect x="6" y="60" width="68" height="13" rx="4" fill="url(#oc)" stroke="#fff2b0" strokeWidth="2" />
    <path d="M10 63 H70" stroke="#fffbe0" strokeWidth="2.5" opacity="0.75" />
    <circle cx="40" cy="12" r="5" fill="#ff4f6a" stroke="#ffd7de" strokeWidth="1.4" />
    <circle cx="13" cy="22" r="3.6" fill="#4fb4ff" stroke="#d6ecff" strokeWidth="1.2" />
    <circle cx="67" cy="22" r="3.6" fill="#4fb4ff" stroke="#d6ecff" strokeWidth="1.2" />
    <path d="M18 66 H62" stroke="#5f3f08" strokeWidth="2" opacity="0.6" />
  </g>,
  // 1 chalice
  <g key="chalice">
    <Metal id="och" stops={GOLD} />
    <path d="M12 12 H68 C68 42 55 51 44 53 V63 H58 V72 H22 V63 H36 V53 C25 51 12 42 12 12 Z" fill="url(#och)" stroke="#fff2b0" strokeWidth="2" strokeLinejoin="round" />
    <path d="M16 20 H64" stroke="#8b1d2c" strokeWidth="5" opacity="0.8" />
    <path d="M18 15 C20 34 28 44 38 48" stroke="#ffffff" strokeWidth="3" opacity="0.55" fill="none" strokeLinecap="round" />
    <ellipse cx="30" cy="66" rx="10" ry="2.4" fill="#ffffff" opacity="0.35" />
  </g>,
  // 2 shield
  <g key="shield">
    <defs>
      <linearGradient id="osh" x1="0.2" y1="0" x2="0.8" y2="1">
        <stop offset="0" stopColor="#a8d4ff" />
        <stop offset="0.5" stopColor="#3f6fd1" />
        <stop offset="1" stopColor="#16295e" />
      </linearGradient>
    </defs>
    <path d="M40 4 L72 15 V42 C72 59 57 70 40 76 C23 70 8 59 8 42 V15 Z" fill="url(#osh)" stroke="#f6d56a" strokeWidth="3" strokeLinejoin="round" />
    <path d="M40 12 L64 20 V41 C64 53 53 62 40 67 C27 62 16 53 16 41 V20 Z" fill="none" stroke="#dfeaff" strokeOpacity="0.5" strokeWidth="1.6" />
    <path d="M40 20 L47 36 H33 Z M40 60 L33 44 H47 Z" fill="#f6d56a" stroke="#fff2b0" strokeWidth="1" />
    <path d="M14 18 L26 14" stroke="#ffffff" strokeWidth="3" opacity="0.6" strokeLinecap="round" />
  </g>,
  // 3 helm
  <g key="helm">
    <defs>
      <linearGradient id="oh" x1="0.25" y1="0" x2="0.75" y2="1">
        <stop offset="0" stopColor="#f2f5fb" />
        <stop offset="0.5" stopColor="#9aa5bb" />
        <stop offset="1" stopColor="#49536a" />
      </linearGradient>
    </defs>
    <path d="M40 6 C29 6 24 12 23 18 C31 14 49 14 57 18 C56 12 51 6 40 6 Z" fill="#d8283c" />
    <path d="M23 18 C28 13 52 13 57 18 C63 24 66 30 66 38 V66 H54 V46 H26 V66 H14 V38 C14 30 17 24 23 18 Z" fill="url(#oh)" stroke="#f6d56a" strokeWidth="2.4" strokeLinejoin="round" />
    <path d="M40 14 V40" stroke="#6d7688" strokeWidth="2" opacity="0.7" />
    <rect x="26" y="33" width="28" height="7" rx="2.5" fill="#12141a" stroke="#f6d56a" strokeWidth="1" />
    <path d="M19 26 C22 20 30 17 38 17" stroke="#ffffff" strokeWidth="3" opacity="0.6" fill="none" strokeLinecap="round" />
  </g>,
  <Gem key="ruby" id="gr" c1="#ff97a6" c2="#e02646" c3="#7a0a20" shape="sq" />,
  <Gem key="sapphire" id="gs" c1="#a5d8ff" c2="#3f7de0" c3="#132c6e" shape="drop" />,
  <Gem key="emerald" id="ge" c1="#a4f7cd" c2="#21b96e" c3="#06482c" shape="tri" />,
  <Gem key="topaz" id="gt" c1="#fff0a8" c2="#f0b02a" c3="#8a5604" shape="sq" />,
  // 8 lightning bolt (scatter)
  <g key="bolt">
    <defs>
      <radialGradient id="ob-bg" cx="0.5" cy="0.42" r="0.62">
        <stop offset="0" stopColor="#2c4a9e" />
        <stop offset="1" stopColor="#0a1230" />
      </radialGradient>
      <linearGradient id="ob" x1="0.3" y1="0" x2="0.7" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.45" stopColor="#ffe97a" />
        <stop offset="1" stopColor="#58b4ff" />
      </linearGradient>
    </defs>
    <circle cx="40" cy="40" r="33" fill="url(#ob-bg)" stroke="#7fd0ff" strokeWidth="3" />
    <circle cx="40" cy="40" r="27" fill="none" stroke="#7fd0ff" strokeOpacity="0.35" strokeWidth="1.5" />
    <path d="M47 7 L21 45 H37 L31 73 L59 33 H43 Z" fill="url(#ob)" stroke="#ffffff" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M46 12 L28 41" stroke="#ffffff" strokeWidth="2.4" opacity="0.8" strokeLinecap="round" />
  </g>
];

export const CRYSTAL_ART: ReactNode[] = [
  <Gem key="d" id="cd" c1="#f2feff" c2="#7fdcff" c3="#2a7fb8" shape="oct" />,
  <Gem key="r" id="cr" c1="#ff9ec0" c2="#e02a6e" c3="#6e0836" shape="sq" />,
  <Gem key="e" id="ce" c1="#a8f7d2" c2="#22c478" c3="#065233" shape="tri" />,
  <Gem key="s" id="cs" c1="#a8ccff" c2="#3f74e0" c3="#152a6e" shape="drop" />,
  <Gem key="a" id="ca" c1="#e3bfff" c2="#9a4de0" c3="#3d0f6e" shape="oct" />,
  <Gem key="c" id="cc" c1="#fff0a8" c2="#f0b02a" c3="#8a5604" shape="sq" />,
  // 6 prism wild
  <g key="p">
    <defs>
      <linearGradient id="cp" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.35" stopColor="#b7f4ff" />
        <stop offset="0.65" stopColor="#d8b4ff" />
        <stop offset="1" stopColor="#7a4cff" />
      </linearGradient>
    </defs>
    <path d="M40 2 L76 40 L40 78 L4 40 Z" fill="url(#cp)" stroke="#f6d56a" strokeWidth="3" strokeLinejoin="round" />
    <path d="M40 2 L40 78 M4 40 H76" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="1.2" />
    <path d="M40 2 L58 40 L40 78 L22 40 Z" fill="#ffffff" opacity="0.3" />
    <text x="40" y="50" textAnchor="middle" fontSize="24" fontWeight="900" fill="#3b1a8f" fontFamily="serif">W</text>
  </g>
];

/* ------------------------------------------------------------------ */
/* Painted-look characters. Built from layered shaded paths; soft      */
/* blur on the shadow layers is what gives the airbrushed finish.      */
/* ------------------------------------------------------------------ */

export function OlympusGod({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 250" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="og-halo" cx="0.5" cy="0.32" r="0.55">
          <stop offset="0" stopColor="#ffe97a" stopOpacity="0.5" />
          <stop offset="0.6" stopColor="#7a9bff" stopOpacity="0.18" />
          <stop offset="1" stopColor="#7a9bff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="og-skin" x1="0.3" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#f2c49b" />
          <stop offset="0.6" stopColor="#d99a6c" />
          <stop offset="1" stopColor="#a5653f" />
        </linearGradient>
        <linearGradient id="og-hair" x1="0.25" y1="0" x2="0.75" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.55" stopColor="#c9d2e4" />
          <stop offset="1" stopColor="#7e8aa5" />
        </linearGradient>
        <linearGradient id="og-armor" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#4a5f9e" />
          <stop offset="0.55" stopColor="#24345e" />
          <stop offset="1" stopColor="#101a38" />
        </linearGradient>
        <linearGradient id="og-bolt" x1="0.3" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#ffe97a" />
          <stop offset="1" stopColor="#58b4ff" />
        </linearGradient>
        <filter id="og-soft" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <filter id="og-glow" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* halo */}
      <circle cx="100" cy="86" r="88" fill="url(#og-halo)" />

      {/* back hair mass */}
      <path d="M100 14 C60 14 44 44 46 78 C47 106 40 128 34 150 C52 142 58 120 58 104 L142 104 C142 120 148 142 166 150 C160 128 153 106 154 78 C156 44 140 14 100 14 Z" fill="url(#og-hair)" />
      {/* hair shading, blurred for the painted look */}
      <g filter="url(#og-soft)" opacity="0.55">
        <path d="M52 60 C50 90 46 116 40 134 C50 124 56 108 57 96 Z" fill="#5d6880" />
        <path d="M148 60 C150 90 154 116 160 134 C150 124 144 108 143 96 Z" fill="#5d6880" />
        <path d="M100 16 C78 16 62 30 56 48 C70 36 86 30 100 30 C114 30 130 36 144 48 C138 30 122 16 100 16 Z" fill="#8e99b2" />
      </g>

      {/* shoulders / armor */}
      <path d="M38 250 C40 206 62 186 100 184 C138 186 160 206 162 250 Z" fill="url(#og-armor)" />
      <path d="M38 250 C40 206 62 186 100 184 C138 186 160 206 162 250" fill="none" stroke="#f6d56a" strokeWidth="2.5" opacity="0.8" />
      <path d="M62 250 L74 200 L100 192 L126 200 L138 250 Z" fill="#1a2547" stroke="#f6d56a" strokeWidth="1.6" opacity="0.9" />
      <circle cx="100" cy="214" r="9" fill="url(#og-bolt)" stroke="#f6d56a" strokeWidth="1.6" />

      {/* neck + face */}
      <path d="M86 128 H114 V156 C114 166 86 166 86 156 Z" fill="#c98255" />
      <path d="M100 40 C76 40 64 60 64 84 C64 110 78 134 100 134 C122 134 136 110 136 84 C136 60 124 40 100 40 Z" fill="url(#og-skin)" />
      {/* face shading */}
      <g filter="url(#og-soft)">
        <path d="M118 52 C128 62 132 74 131 88 C130 108 120 124 106 130 C118 118 124 102 124 86 C124 72 122 60 118 52 Z" fill="#8a4f2e" opacity="0.5" />
        <path d="M72 92 C74 108 82 122 92 128 C82 114 77 100 76 88 Z" fill="#f7d3ae" opacity="0.7" />
        <ellipse cx="84" cy="96" rx="7" ry="4.5" fill="#e2905f" opacity="0.5" />
        <ellipse cx="118" cy="96" rx="6" ry="4" fill="#b06a41" opacity="0.45" />
      </g>
      {/* brow + nose */}
      <path d="M74 74 C80 70 88 70 93 73 M107 73 C112 70 120 70 126 74" stroke="#5b3a22" strokeWidth="3.4" fill="none" strokeLinecap="round" />
      <path d="M100 78 L96 100 C96 104 104 104 104 100 Z" fill="#c98255" />
      {/* glowing eyes */}
      <g filter="url(#og-glow)">
        <path d="M78 82 C82 79 89 79 92 82 C89 85 82 85 78 82 Z" fill="#bfe8ff" />
        <path d="M108 82 C111 79 118 79 122 82 C118 85 111 85 108 82 Z" fill="#bfe8ff" />
        <circle cx="86" cy="82" r="2.2" fill="#1e90ff" />
        <circle cx="114" cy="82" r="2.2" fill="#1e90ff" />
      </g>

      {/* beard: layered flowing locks */}
      <path d="M64 96 C60 130 66 158 82 172 C92 180 108 180 118 172 C134 158 140 130 136 96 C132 112 126 118 120 120 C126 138 120 156 100 162 C80 156 74 138 80 120 C74 118 68 112 64 96 Z" fill="url(#og-hair)" />
      <g filter="url(#og-soft)">
        <path d="M76 132 C78 148 86 160 96 166 C86 152 82 140 82 128 Z" fill="#ffffff" opacity="0.75" />
        <path d="M124 126 C124 142 118 156 106 166 C120 158 128 144 128 130 Z" fill="#6d7891" opacity="0.6" />
        <path d="M92 172 C97 174 103 174 108 172 C104 176 96 176 92 172 Z" fill="#6d7891" opacity="0.6" />
      </g>
      {/* mustache */}
      <path d="M82 112 C88 106 96 106 100 110 C104 106 112 106 118 112 C114 118 106 119 100 116 C94 119 86 118 82 112 Z" fill="url(#og-hair)" stroke="#e8edf7" strokeWidth="0.8" />

      {/* gold circlet with storm emblem */}
      <path d="M66 52 C74 40 86 34 100 34 C114 34 126 40 134 52 L130 58 C122 47 112 42 100 42 C88 42 78 47 70 58 Z" fill="url(#og-bolt)" stroke="#f6d56a" strokeWidth="1.4" />
      <path d="M103 30 L95 44 H101 L97 56 L109 42 H103 Z" fill="#ffe97a" stroke="#fffbe0" strokeWidth="0.8" />

      {/* lightning bolt in hand (foreground right) */}
      <g filter="url(#og-glow)">
        <path d="M168 128 L146 184 H160 L152 232 L186 168 H168 L180 128 Z" fill="url(#og-bolt)" stroke="#fffbe0" strokeWidth="1.6" strokeLinejoin="round" className="tsl-godbolt" />
      </g>
    </svg>
  );
}

export function CrystalOracle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 250" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="co-halo" cx="0.5" cy="0.3" r="0.55">
          <stop offset="0" stopColor="#d8b4ff" stopOpacity="0.5" />
          <stop offset="0.6" stopColor="#7a4cff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#7a4cff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="co-hood" x1="0.25" y1="0" x2="0.75" y2="1">
          <stop offset="0" stopColor="#5b3aa8" />
          <stop offset="0.55" stopColor="#341a6e" />
          <stop offset="1" stopColor="#160a38" />
        </linearGradient>
        <linearGradient id="co-skin" x1="0.3" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#f6e4f2" />
          <stop offset="0.6" stopColor="#ddbce0" />
          <stop offset="1" stopColor="#a87fb4" />
        </linearGradient>
        <linearGradient id="co-hair" x1="0.3" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#efe6ff" />
          <stop offset="0.6" stopColor="#b79ae0" />
          <stop offset="1" stopColor="#6a4a9e" />
        </linearGradient>
        <linearGradient id="co-prism1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b7f4ff" />
          <stop offset="1" stopColor="#2a9fd8" />
        </linearGradient>
        <linearGradient id="co-prism2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffd7f2" />
          <stop offset="1" stopColor="#c22a9e" />
        </linearGradient>
        <linearGradient id="co-prism3" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3b0" />
          <stop offset="1" stopColor="#d88a2a" />
        </linearGradient>
        <filter id="co-soft" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <filter id="co-glow" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <circle cx="100" cy="84" r="88" fill="url(#co-halo)" />

      {/* hood */}
      <path d="M100 10 C58 10 40 46 42 88 C43 118 36 148 28 176 C48 168 56 148 57 128 L143 128 C144 148 152 168 172 176 C164 148 157 118 158 88 C160 46 142 10 100 10 Z" fill="url(#co-hood)" stroke="#8a5ce0" strokeWidth="1.4" />
      <g filter="url(#co-soft)" opacity="0.6">
        <path d="M50 70 C48 100 44 130 36 158 C48 144 54 122 55 106 Z" fill="#0e0626" />
        <path d="M150 70 C152 100 156 130 164 158 C152 144 146 122 145 106 Z" fill="#0e0626" />
        <path d="M100 14 C76 14 58 30 52 52 C68 38 84 32 100 32 C116 32 132 38 148 52 C142 30 124 14 100 14 Z" fill="#6a4a9e" />
      </g>

      {/* hair framing the face */}
      <path d="M100 46 C78 46 66 64 66 88 C66 96 67 104 70 112 C74 92 80 76 88 68 C84 84 84 100 88 114 C92 96 96 82 100 74 C104 82 108 96 112 114 C116 100 116 84 112 68 C120 76 126 92 130 112 C133 104 134 96 134 88 C134 64 122 46 100 46 Z" fill="url(#co-hair)" />

      {/* shoulders */}
      <path d="M44 250 C46 210 66 190 100 188 C134 190 154 210 156 250 Z" fill="url(#co-hood)" stroke="#8a5ce0" strokeWidth="1.6" />
      {/* shoulder crystals */}
      <path d="M56 236 L66 206 L76 236 Z" fill="url(#co-prism1)" stroke="#dffaff" strokeWidth="1" />
      <path d="M124 236 L134 206 L144 236 Z" fill="url(#co-prism2)" stroke="#ffe0f4" strokeWidth="1" />

      {/* neck + face */}
      <path d="M88 126 H112 V152 C112 162 88 162 88 152 Z" fill="#c495d2" />
      <path d="M100 52 C80 52 70 68 70 90 C70 112 82 132 100 132 C118 132 130 112 130 90 C130 68 120 52 100 52 Z" fill="url(#co-skin)" />
      <g filter="url(#co-soft)">
        <path d="M116 60 C124 70 127 80 126 92 C125 110 117 122 106 128 C116 116 121 102 121 88 C121 76 119 66 116 60 Z" fill="#8a5a9e" opacity="0.45" />
        <path d="M76 94 C78 108 85 120 94 126 C85 114 81 102 80 90 Z" fill="#fdf0fa" opacity="0.7" />
        <ellipse cx="86" cy="98" rx="6" ry="4" fill="#e2a8d8" opacity="0.5" />
        <ellipse cx="115" cy="98" rx="5" ry="3.6" fill="#c07fc0" opacity="0.45" />
      </g>
      {/* eyes */}
      <path d="M78 84 C82 81 89 81 92 84 M108 84 C111 81 118 81 122 84" stroke="#4a2a6e" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <g filter="url(#co-glow)">
        <path d="M79 88 C83 85.4 89 85.4 92 88 C89 90.6 83 90.6 79 88 Z" fill="#f2d7ff" />
        <path d="M108 88 C111 85.4 117 85.4 121 88 C117 90.6 111 90.6 108 88 Z" fill="#f2d7ff" />
        <circle cx="86" cy="88" r="2.1" fill="#8a2be2" />
        <circle cx="114" cy="88" r="2.1" fill="#8a2be2" />
      </g>
      {/* nose + lips */}
      <path d="M100 88 L97 102 C97 105 103 105 103 102 Z" fill="#c495d2" />
      <path d="M93 112 C97 115 103 115 107 112 C103 117 97 117 93 112 Z" fill="#a94f8e" />

      {/* prism diadem */}
      <path d="M70 62 C80 52 90 48 100 48 C110 48 120 52 130 62 L126 68 C117 59 109 55 100 55 C91 55 83 59 74 68 Z" fill="url(#co-hair)" stroke="#e8ddff" strokeWidth="0.8" />
      <path d="M97 34 L103 34 L100 18 Z" fill="url(#co-prism1)" stroke="#dffaff" strokeWidth="0.8" />
      <path d="M80 42 L86 40 L80 26 Z" fill="url(#co-prism2)" stroke="#ffe0f4" strokeWidth="0.8" />
      <path d="M114 40 L120 42 L120 26 Z" fill="url(#co-prism3)" stroke="#fff3d0" strokeWidth="0.8" />

      {/* floating orb of light in hand */}
      <g filter="url(#co-glow)">
        <circle cx="164" cy="196" r="14" fill="#d8b4ff" opacity="0.85" className="tsl-orb" />
        <circle cx="164" cy="196" r="7" fill="#ffffff" opacity="0.9" />
      </g>
    </svg>
  );
}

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
      <defs>
        <linearGradient id="ot-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2c4aa8" />
          <stop offset="1" stopColor="#0b1230" />
        </linearGradient>
        <linearGradient id="ot-bolt" x1="0.3" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#ffe97a" />
          <stop offset="1" stopColor="#58b4ff" />
        </linearGradient>
      </defs>
      <rect x="30" y="20" width="140" height="88" rx="10" fill="url(#ot-sky)" stroke="#f0cd5c" strokeWidth="2.5" />
      <path d="M52 108 V46 M74 108 V46 M126 108 V46 M148 108 V46" stroke="#e8dcb0" strokeWidth="7" opacity=".55" />
      <path d="M36 44 L100 14 L164 44 Z" fill="#f0cd5c" opacity=".9" />
      <path d="M36 44 L100 14 L164 44" fill="none" stroke="#fff6c8" strokeWidth="1.6" opacity=".8" />
      <path d="M108 30 L84 70 H100 L92 102 L122 58 H106 Z" fill="url(#ot-bolt)" stroke="#7fd0ff" strokeWidth="2" />
      <circle cx="100" cy="66" r="34" fill="#ffe97a" opacity=".12" />
    </g>
  );
}
export function crystalTile(): ReactNode {
  return (
    <g>
      <defs>
        <linearGradient id="ct-main" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d8f6ff" />
          <stop offset="0.5" stopColor="#7fd0ff" />
          <stop offset="1" stopColor="#2a7fb8" />
        </linearGradient>
      </defs>
      <path d="M100 14 L140 52 L100 112 L60 52 Z" fill="url(#ct-main)" stroke="#fff" strokeWidth="2" />
      <path d="M60 52 H140 M100 14 L84 52 L100 112 L116 52 Z" fill="none" stroke="#fff" strokeOpacity=".65" />
      <path d="M100 14 L84 52 H116 Z" fill="#ffffff" opacity=".35" />
      <path d="M40 70 L58 52 L70 88 L50 104 Z" fill="#ff6b9a" stroke="#fff" strokeWidth="1.5" />
      <path d="M44 66 L58 54" stroke="#fff" strokeWidth="2" opacity=".6" />
      <path d="M160 70 L142 52 L130 88 L150 104 Z" fill="#6bf2b0" stroke="#fff" strokeWidth="1.5" />
      <path d="M156 66 L142 54" stroke="#fff" strokeWidth="2" opacity=".6" />
    </g>
  );
}
