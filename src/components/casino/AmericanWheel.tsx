'use client';

/**
 * The American wheel: thirty-eight pockets, 0 and 00 included.
 *
 * The ring is laid out once and then rotated with a CSS transition, so the ball
 * and the pocket it lands in are the same object: the pocket the server drew
 * comes to rest under the marker when the spin ends. Nothing here decides the
 * number; it only shows the one the server already settled.
 */

const ORDER = [
  0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1,
  37, 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2
];
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const N = ORDER.length;
const STEP = 360 / N;
const SIZE = 260;

function color(n: number) {
  if (n === 0 || n === 37) return '#0f8a52';
  return RED.has(n) ? '#b3162b' : '#15151b';
}

export function AmericanWheel({
  result,
  spinning,
  spinKey
}: {
  result?: number;
  spinning: boolean;
  spinKey: number;
}) {
  const index = result === undefined ? 0 : Math.max(0, ORDER.indexOf(result === 37 ? 37 : result));
  // Five full turns, then the drawn pocket to the top marker.
  const rotation = spinning || result !== undefined ? 360 * 5 - index * STEP : 0;

  return (
    <div className="relative mx-auto grid place-items-center" style={{ width: SIZE, height: SIZE }}>
      <div className="absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1 text-gold">▼</div>
      <div
        key={spinKey}
        className="absolute inset-0 rounded-full border-4 border-gold/40 bg-[#0b0b10]"
        style={{
          transform: `rotate(${rotation}deg)`,
          transition: spinning ? 'transform 5000ms cubic-bezier(.12,.72,.06,1)' : 'none'
        }}
      >
        {ORDER.map((n, i) => (
          <span
            key={`${n}-${i}`}
            className="absolute grid h-6 w-6 place-items-center rounded-full text-[10px] font-black text-white"
            style={{
              left: '50%',
              top: '50%',
              marginLeft: -12,
              marginTop: -12,
              background: color(n),
              // Rotate to the pocket's angle, then push it out to the rim.
              transform: `rotate(${i * STEP}deg) translateY(-104px)`
            }}
          >
            {n === 37 ? '00' : n}
          </span>
        ))}
      </div>
      <div className="z-10 grid h-16 w-16 place-items-center rounded-full border-2 border-gold/50 bg-black text-center">
        <span className="text-xs font-black text-gold">{spinning ? '…' : result === undefined ? '◈' : result === 37 ? '00' : result}</span>
      </div>
    </div>
  );
}
