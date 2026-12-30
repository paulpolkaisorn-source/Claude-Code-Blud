// Colours, finishes and the tiling pictures of every material. "size" is the metres that one picture covers.
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const hash = (x, y, s = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth noise that repeats every n cells over 0..1. */
const noise = (u, v, n, s = 0) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), f = t => t * t * (3 - 2 * t), a = f(x - i), b = f(y - j), g = (p, q) => hash(((p % n) + n) % n, ((q % n) + n) % n, s); return mix([mix([g(i, j)], [g(i + 1, j)], a)[0]], [mix([g(i, j + 1)], [g(i + 1, j + 1)], a)[0]], b)[0]; };
const fbm = (u, v, n, s) => 0.55 * noise(u, v, n, s) + 0.3 * noise(u, v, n * 2, s + 1) + 0.15 * noise(u, v, n * 4, s + 2);
const fr = x => x - Math.floor(x);

const checker = (a, b) => (u, v) => { const c = (Math.floor(u * 2) + Math.floor(v * 2)) % 2 ? hex(a) : hex(b), e = Math.min(fr(u * 2), fr(v * 2), 1 - fr(u * 2), 1 - fr(v * 2)); return mix(mix(c, [120, 100, 130], e < 0.012 ? 0.35 : 0), [255, 255, 255], 0.08 * fbm(u, v, 6, 3)); };
const tiles = (a, line, n) => (u, v) => { const x = fr(u * n), y = fr(v * n), e = Math.min(x, y, 1 - x, 1 - y); return e < 0.045 ? hex(line) : mix(hex(a), [255, 255, 255], 0.35 * hash(Math.floor(u * n), Math.floor(v * n), 5) + 0.15 * (x + y) / 2); };
const planks = (a, b) => (u, v) => { const r = Math.floor(v * 6), o = hash(r, 0, 9), c = Math.floor(fr(u + o) * 2), t = hash(r, c, 4), e = Math.min(fr(v * 6), 1 - fr(v * 6)), g = noise(u, v, 32, r) * 0.5 + 0.5 * fr(noise(u, v, 4, r + 20) * 6); return mix(mix(hex(a), hex(b), t * 0.6 + g * 0.4), [60, 40, 50], e < 0.03 || fr(fr(u + o) * 2) < 0.006 ? 0.45 : 0); };
const stripes = (a, b, dot) => (u, v) => { const s = fr(u * 4), c = s < 0.5 ? hex(a) : hex(b), dx = fr(u * 4 + 0.25) - 0.5, dy = fr(v * 4 + (Math.floor(u * 4 + 0.25) % 2) * 0.5) - 0.5, q = Math.hypot(dx * 1.4, dy), petal = 0.13 + 0.05 * Math.cos(5 * Math.atan2(dy, dx * 1.4)); return dot && q < petal ? hex(q < 0.04 ? '#ffe9a8' : dot) : mix(c, [255, 255, 255], Math.abs(s - 0.5) < 0.02 || s < 0.02 ? 0.5 : 0); };
const damask = (a, b) => (u, v) => { const x = fr(u * 3) - 0.5, y = fr(v * 3 + (Math.floor(u * 3) % 2) * 0.5) - 0.5, r = Math.hypot(x, y), t = Math.atan2(y, x), k = Math.sin(r * 34 + 3 * Math.cos(4 * t)) * (r < 0.47 ? 1 : -1); return mix(hex(a), hex(b), k > 0.2 ? 0.75 : 0.08); };
const clouds = (a, b) => (u, v) => mix(hex(a), hex(b), Math.max(0, Math.min(1, (fbm(u, v, 4, 7) - 0.45) * 5)));
const speck = (a, b, n = 24, k = 1) => (u, v) => mix(hex(a), hex(b), k * fbm(u, v, n, 2));
const meadow = (u, v) => { const g = mix(hex('#6fc07c'), hex('#a4e39a'), fbm(u, v, 12, 4)); const n = 9, i = Math.floor(u * n), j = Math.floor(v * n), h = hash(i, j, 11); if (h > 0.62) { const x = fr(u * n) - 0.3 - 0.4 * hash(i, j, 1), y = fr(v * n) - 0.3 - 0.4 * hash(i, j, 2), r = Math.hypot(x, y); if (r < 0.035) return hex('#ffe27a'); if (r < 0.085 + 0.03 * Math.cos(5 * Math.atan2(y, x))) return hex(['#ffffff', '#ffc2e2', '#d9c4ff'][Math.floor(h * 97) % 3]); } return g; };
const scales = (a, b) => (u, v) => { const n = 6; let best = 0; for (const k of [1, 0]) { const row = Math.floor(v * n) + k, x = u * n + (((row % 2) + 2) % 2) * 0.5, c = Math.floor(x), dx = x - c - 0.5, dy = row + 0.55 - v * n; if (Math.hypot(dx, dy) < 0.56) best = 0.25 + 0.75 * hash(((c % n) + n) % n, ((row % n) + n) % n, 6) - (Math.hypot(dx, dy) > 0.49 ? 0.8 : 0); } return best < 0 ? mix(hex(a), [60, 40, 90], 0.4) : mix(hex(a), hex(b), best); };
const brick = (a, b, line) => (u, v) => { const n = 8, r = Math.floor(v * n), x = u * 4 + (r % 2) * 0.5, c = Math.floor(x), e = Math.min(fr(x) * 2, (1 - fr(x)) * 2, fr(v * n), 1 - fr(v * n)); return e < 0.07 ? hex(line) : mix(hex(a), hex(b), hash(c % 4, r, 8)); };
const carpet = (a, b, c) => (u, v) => { const x = fr(u * 2) - 0.5, y = fr(v * 2) - 0.5, d = Math.abs(x) + Math.abs(y), k = d < 0.12 ? hex(c) : d < 0.2 ? hex(a) : d < 0.3 ? hex(b) : d > 0.44 && d < 0.5 ? hex(c) : hex(a); return mix(k, [30, 10, 40], 0.22 * hash(Math.floor(u * 256), Math.floor(v * 256))); };
const arcadeRug = (u, v) => { const base = mix(hex('#2a1d5c'), hex('#1b1240'), noise(u, v, 8)); for (let k = 0; k < 14; k++) { const x = hash(k, 1, 31), y = hash(k, 2, 31), r = 0.02 + 0.05 * hash(k, 3, 31); let dx = Math.abs(u - x), dy = Math.abs(v - y); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const d = k % 3 ? Math.hypot(dx, dy) : Math.max(dx, dy); if (Math.abs(d - r) < 0.011) return hex(['#ff5fb7', '#4ff0e4', '#ffe45c', '#a27bff'][k % 4]); } return base; };
const tv = (u, v) => { const g = 60 + 180 * hash(Math.floor(u * 128), Math.floor(v * 128), 77); return mix([g, g, g + 15], hex('#9fd8ff'), Math.floor(v * 64) % 2 ? 0.25 : 0.05); };
const books = (u, v) => { const row = Math.floor(v * 4), x = Math.floor(u * 28), t = hash(x, row, 51), y = fr(v * 4); if (y < 0.08) return hex('#8a5f6e'); if (y > 0.72 + 0.22 * t) return hex('#4a3047'); const c = hex(['#f38bb0', '#7cc7e8', '#f7d774', '#9b87d8', '#86d1a8', '#f4a47c', '#fff0dc'][Math.floor(t * 7)]); return fr(u * 28) < 0.08 ? mix(c, [40, 20, 50], 0.5) : Math.abs(y - 0.35) < 0.03 ? mix(c, [255, 240, 200], 0.7) : c; };
const water = (u, v) => { const a = Math.abs(fbm(u, v, 5, 60) - 0.5), b = Math.abs(fbm(u + 0.37, v + 0.11, 5, 70) - 0.5); return mix(hex('#63cfe4'), [255, 255, 255], 0.75 * Math.max(0, 1 - Math.min(a, b) * 26)); };
const backroom = (u, v) => { const x = fr(u * 5), y = fr(v * 5 + Math.floor(u * 5) * 0.5), c = Math.abs(x - 0.5) + Math.abs(y - 0.5) * 0.6; return mix(hex('#e8d06b'), hex('#d6b94f'), (c > 0.24 && c < 0.31 ? 0.9 : 0) + 0.3 * fbm(u, v, 3, 5)); };

const m = (color, o = {}) => ({ color, rough: 0.85, metal: 0, size: 2, ...o });
export const MATERIALS = {
  grass: m('#8fd48a', { tex: meadow, size: 7 }),
  rock: m('#b39ac9', { tex: speck('#8d78ad', '#d3bfe2', 7), size: 14 }),
  path: m('#f3d3e4', { tex: checker('#f7b9d4', '#fff4f8'), size: 2.4 }),
  checker: m('#e7c4dc', { tex: checker('#ef9fc6', '#fff8f2'), size: 2, rough: 0.25 }),
  checker_blue: m('#b8d6ee', { tex: checker('#86bfe6', '#fbfdff'), size: 2, rough: 0.25 }),
  pool_tile: m('#dff3f5', { tex: tiles('#d9f1f4', '#8ec9d6', 8), size: 2, rough: 0.2 }),
  pool_floor: m('#a9dfe8', { tex: tiles('#93d6e4', '#5fb0c6', 8), size: 2, rough: 0.2 }),
  wood: m('#c79a86', { tex: planks('#b98573', '#dcb399'), size: 3, rough: 0.6 }),
  wood_dark: m('#7d5568', { tex: planks('#6d475b', '#94697a'), size: 3, rough: 0.6 }),
  carpet: m('#a83f7d', { tex: carpet('#a83f7d', '#d56aa3', '#f7cf7d'), size: 2.4, rough: 1 }),
  carpet_blue: m('#4d63a8', { tex: carpet('#4d63a8', '#7e98d8', '#f5d9ec'), size: 2.4, rough: 1 }),
  arcade_rug: m('#2a1d5c', { tex: arcadeRug, size: 5, rough: 1 }),
  wall_pink: m('#f6c6da', { tex: stripes('#f9cfe0', '#f3b9d2', '#fff3f8'), size: 2.4 }),
  wall_mint: m('#bfe6d3', { tex: damask('#c8ebda', '#a3d8c0'), size: 3 }),
  wall_sky: m('#a9d4f5', { tex: clouds('#8fc6f2', '#ffffff'), size: 8 }),
  wall_yellow: m('#e4ca65', { tex: backroom, size: 2.4 }),
  wall_lilac: m('#cdb7ec', { tex: damask('#d3c0f0', '#b79ce2'), size: 3 }),
  wall_red: m('#a8233f', { tex: damask('#a8233f', '#7d1530'), size: 3 }),
  wall_night: m('#2b2a66', { tex: speck('#232257', '#3b3a86', 5), size: 6 }),
  facade: m('#f7cfdc', { tex: (u, v) => mix(hex('#f7cfdc'), hex('#d99fb8'), fr(v * 8) < 0.07 ? 0.8 : 0.12 * fr(v * 8)), size: 2 }),
  facade_blue: m('#bcd7f0', { tex: (u, v) => mix(hex('#bcd7f0'), hex('#8fb1d6'), fr(v * 8) < 0.07 ? 0.8 : 0.12 * fr(v * 8)), size: 2 }),
  brick: m('#d99aa6', { tex: brick('#d58c9b', '#e9b3b4', '#f8e6e2'), size: 2 }),
  roof: m('#9a86cf', { tex: scales('#8873c4', '#b7a4e6'), size: 3 }),
  roof_teal: m('#7fc4c4', { tex: scales('#66b0b4', '#a5dcd6'), size: 3 }),
  trim: m('#fffaf3', { rough: 0.6 }),
  ceiling: m('#fbf3f7', { rough: 0.95 }),
  marble: m('#f4eef6', { tex: (u, v) => mix(hex('#fbf7fb'), hex('#cbb9d8'), Math.max(0, 1 - Math.abs(fbm(u, v, 3, 40) - 0.5) * 22) * 0.7), size: 4, rough: 0.2 }),
  books: m('#c98aa6', { tex: books, size: 2 }),
  red: m('#e8505b', { rough: 0.45 }), orange: m('#f99b5b', { rough: 0.45 }), yellow: m('#ffd95e', { rough: 0.45 }), green: m('#6ecb8b', { rough: 0.5 }),
  blue: m('#5c9ded', { rough: 0.45 }), purple: m('#a07be0', { rough: 0.45 }), pink: m('#ff94c2', { rough: 0.45 }), mint: m('#a8ecd2', { rough: 0.5 }),
  cream: m('#fff1cf', { rough: 0.7 }), white: m('#ffffff', { rough: 0.5 }), black: m('#231a2e', { rough: 0.5 }), grey: m('#a9a3b8', { rough: 0.6 }),
  gold: m('#f2c14e', { rough: 0.25, metal: 0.9 }), chrome: m('#d8dfea', { rough: 0.12, metal: 1 }), mirror: m('#cfe3ee', { rough: 0.03, metal: 1 }),
  hedge: m('#4fa36c', { tex: speck('#3b8a58', '#7cc98a', 20), size: 3 }), leaf: m('#ffb3d6', { tex: speck('#ff9dcb', '#ffd6ea', 10), size: 4, col: false }), leaf_blue: m('#a6d8ff', { tex: speck('#8cc9fb', '#d9efff', 10), size: 4, col: false }),
  trunk: m('#a58aa8', { tex: speck('#8c7093', '#bfa6c2', 14), size: 2 }), petal: m('#fff6fb', { col: false }), stem: m('#7fc98c', { col: false }),
  glass: m('#cdeeff', { rough: 0.05, alpha: 0.28 }), water: m('#7fdcec', { tex: water, size: 9, rough: 0.05, alpha: 0.72, col: false }),
  cloud: m('#ffffff', { glow: '#6a5a78', col: false }), moon: m('#fff3c4', { glow: '#7a6a3a' }), star: m('#ffe98f', { glow: '#c9a53a', col: false }),
  lamp: m('#fff3cf', { glow: '#ffdf9a', col: false }), neon_pink: m('#ff7ac8', { glow: '#ff4fb4', col: false }), neon_blue: m('#7af4ff', { glow: '#37dcf0', col: false }), tv: m('#9aa6b8', { tex: tv, size: 1, glow: '#ffffff', glowTex: true }),
  r1: m('#ff8a94', { glow: '#5a1c22', col: false }), r2: m('#ffc08a', { glow: '#5a3416', col: false }), r3: m('#fff09a', { glow: '#5a5016', col: false }), r4: m('#a6efb4', { glow: '#1c5a2a', col: false }), r5: m('#9accff', { glow: '#1c3c5a', col: false }), r6: m('#cbaaff', { glow: '#3a1c5a', col: false }),
};
