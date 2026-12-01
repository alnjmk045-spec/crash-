// RTP simulation for the 5x3 slot engine.
const SYMBOLS = 7;
const WEIGHTS = [2, 3, 5, 7, 9, 12, 15];
const TOTAL = WEIGHTS.reduce((a, b) => a + b, 0);
const PAY = [
  { 3: 2.5, 4: 8, 5: 25 },
  { 3: 2.0, 4: 6, 5: 18 },
  { 3: 1.5, 4: 4, 5: 12 },
  { 3: 1.0, 4: 2.5, 5: 8 },
  { 3: 0.6, 4: 1.5, 5: 5 },
  { 3: 0.4, 4: 1.0, 5: 3 },
  { 3: 0.3, 4: 0.8, 5: 2 }
];
const LINES = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 0, 0],
  [2, 2, 1, 2, 2],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [0, 1, 1, 1, 0]
];
const LINES_N = LINES.length;
const SCATTER = 0;

function pick(f) {
  const t = f * TOTAL;
  let acc = 0;
  for (let i = 0; i < WEIGHTS.length; i++) {
    acc += WEIGHTS[i];
    if (t < acc) return i;
  }
  return WEIGHTS.length - 1;
}

function spin(scale) {
  const grid = [];
  for (let r = 0; r < 5; r++) {
    const col = [];
    for (let row = 0; row < 3; row++) col.push(pick(Math.random()));
    grid.push(col);
  }
  let mult = 0;
  for (const line of LINES) {
    const seq = line.map((row, reel) => grid[reel][row]);
    const first = seq[0];
    let n = 1;
    for (let i = 1; i < 5; i++) {
      if (seq[i] === first) n++;
      else break;
    }
    if (n >= 3) mult += (PAY[first][n] || 0) * scale;
  }
  // scatter anywhere
  let sc = 0;
  for (let r = 0; r < 5; r++) for (let row = 0; row < 3; row++) if (grid[r][row] === SCATTER) sc++;
  if (sc >= 3) mult += (sc === 3 ? 2 : sc === 4 ? 10 : 50) * scale;
  return mult;
}

for (const scale of [2.6, 2.7, 2.76, 2.8]) {
  let total = 0;
  let hits = 0;
  const N = 400000;
  for (let i = 0; i < N; i++) {
    const m = spin(scale);
    total += m;
    if (m > 0) hits++;
  }
  console.log(`scale=${scale.toFixed(2)}  RTP=${(total / N).toFixed(4)}  hitRate=${((hits / N) * 100).toFixed(2)}%`);
}
