// Geometry kernel for the map: closed solids in metres, Z up, north = +Y.
import { MATERIALS } from './materials.mjs';

export const solids = [];           // every solid, in world space
export const zones = new Map();     // zone name -> { pivot }
export const markers = [];          // spawn points, rooms, lights, points of interest
let zoneName = 'default';
let X = { m: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] };

export function zone(name, fn, pivot = [0, 0, 0]) {
  const prev = zoneName;
  zoneName = name;
  if (!zones.has(name)) zones.set(name, { pivot: X.t.map((v, i) => v + rotate(pivot)[i]) });
  fn();
  zoneName = prev;
}
const rotate = p => { const m = X.m; return [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]]; };
export const toWorld = p => rotate(p).map((v, i) => v + X.t[i]);
function push(m, t, fn) {
  const prev = X, a = prev.m;
  const n = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) n.push(a[r * 3] * m[c] + a[r * 3 + 1] * m[3 + c] + a[r * 3 + 2] * m[6 + c]);
  X = { m: n, t: toWorld(t) };
  fn();
  X = prev;
}
const D = Math.PI / 180;
/** Runs fn with its origin at x,y,z, turned rz degrees about Z and scaled by s. */
export function at(x, y, z, rz, fn, s = 1) {
  const c = Math.cos(rz * D) * s, q = Math.sin(rz * D) * s;
  push([c, -q, 0, q, c, 0, 0, 0, s], [x, y, z], fn);
}
/** Runs fn tilted about the local x or y axis. */
export function tilt(axis, deg, fn) {
  const c = Math.cos(deg * D), s = Math.sin(deg * D);
  push(axis === 'x' ? [1, 0, 0, 0, c, -s, 0, s, c] : [c, 0, s, 0, 1, 0, -s, 0, c], [0, 0, 0], fn);
}
export function marker(kind, name, p, extra = {}) { markers.push({ kind, name, p: toWorld(p), ...extra }); }
export const light = (x, y, z, color = '#ffe2b8', range = 9) => marker('light', 'LIGHT_' + String(markers.filter(m => m.kind === 'light').length + 1).padStart(3, '0'), [x, y, z], { color, range });

/** Seeded random numbers, so that every build is identical. */
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Adds a closed solid. Faces are convex polygons of vertex indices, wound alike; an inside-out solid is flipped. */
export function solid(mat, verts, faces, { col, hidden, crease = 40 } = {}) {
  if (!MATERIALS[mat]) throw new Error('No material ' + mat);
  const tris = [], hide = [];
  faces.forEach((f, k) => { for (let i = 1; i + 1 < f.length; i++) { tris.push([f[0], f[i], f[i + 1]]); hide.push(hidden ? hidden(k) : false); } });
  const w = verts.map(toWorld);
  let vol = 0;
  const o = w[0];
  for (const [a, b, c] of tris) {
    const p = w[a], q = w[b], r = w[c];
    const px = p[0] - o[0], py = p[1] - o[1], pz = p[2] - o[2], qx = q[0] - o[0], qy = q[1] - o[1], qz = q[2] - o[2], rx = r[0] - o[0], ry = r[1] - o[1], rz = r[2] - o[2];
    vol += px * (qy * rz - qz * ry) + py * (qz * rx - qx * rz) + pz * (qx * ry - qy * rx);
  }
  if (vol < 0) for (const t of tris) [t[1], t[2]] = [t[2], t[1]];
  solids.push({ zone: zoneName, mat, local: verts, world: w, tris, hide, crease, col: col ?? MATERIALS[mat].col ?? true, volume: Math.abs(vol) / 6 });
}

export function box(mat, x0, y0, z0, x1, y1, z1, o) {
  if (x1 - x0 < 1e-5 || y1 - y0 < 1e-5 || z1 - z0 < 1e-5) return;
  const v = [];
  for (let i = 0; i < 8; i++) v.push([i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0]);
  solid(mat, v, [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]], o);
}
/** A box by its middle on the ground: w along x, d along y, h up from z. */
export const block = (mat, x, y, z, w, d, h, o) => box(mat, x - w / 2, y - d / 2, z, x + w / 2, y + d / 2, z + h, o);

function earclip(p) {
  const n = p.length, idx = [...p.keys()];
  let area = 0;
  for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; area += a[0] * b[1] - a[1] * b[0]; }
  if (area < 0) idx.reverse();
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const out = [];
  let guard = 0;
  while (idx.length > 3 && guard++ < 5000) {
    let done = false;
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length];
      const a = p[ia], b = p[ib], c = p[ic];
      if (cross(a, b, c) <= 1e-9) continue;
      if (idx.some(k => k !== ia && k !== ib && k !== ic && cross(a, b, p[k]) >= -1e-12 && cross(b, c, p[k]) >= -1e-12 && cross(c, a, p[k]) >= -1e-12)) continue;
      out.push([ia, ib, ic]); idx.splice(i, 1); done = true; break;
    }
    if (!done) throw new Error('Outline crosses itself: ' + JSON.stringify(p));
  }
  out.push([...idx]);
  return { tris: out, ccw: area > 0 };
}
/** Any flat outline pushed along an axis, from a to b. The outline's (u,v) are (x,y), (x,z) or (y,z). */
export function prism(mat, poly, a, b, axis = 'z', o) {
  const n = poly.length, P = axis === 'z' ? (u, v, w) => [u, v, w] : axis === 'y' ? (u, v, w) => [u, w, v] : (u, v, w) => [w, u, v];
  const v = [...poly.map(p => P(p[0], p[1], a)), ...poly.map(p => P(p[0], p[1], b))];
  const { tris, ccw } = earclip(poly), f = [];
  for (const t of tris) { f.push([t[2], t[1], t[0]]); f.push(t.map(i => i + n)); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; f.push(ccw ? [i, j, j + n, i + n] : [j, i, i + n, j + n]); }
  solid(mat, v, f, o);
}
/** Turns a profile of [radius, height], from bottom to top, around Z. */
export function lathe(mat, x, y, z, prof, n = 16, o) {
  const v = [], ring = prof.map(([r, h]) => { if (r < 1e-6) { v.push([x, y, z + h]); return [v.length - 1]; } const s = v.length; for (let j = 0; j < n; j++) { const a = 2 * Math.PI * (j + 0.5) / n; v.push([x + r * Math.cos(a), y + r * Math.sin(a), z + h]); } return Array.from({ length: n }, (_, j) => s + j); });
  const f = [];
  for (let i = 0; i + 1 < ring.length; i++) for (let j = 0; j < n; j++) {
    const g = (r, k) => r.length === 1 ? r[0] : r[k % n];
    const q = [g(ring[i], j), g(ring[i], j + 1), g(ring[i + 1], j + 1), g(ring[i + 1], j)].filter((e, k, a) => a.indexOf(e) === k);
    if (q.length > 2) f.push(q);
  }
  if (ring[0].length > 1) f.push([...ring[0]].reverse());
  if (ring.at(-1).length > 1) f.push(ring.at(-1));
  solid(mat, v, f, o);
}
export const cyl = (mat, x, y, z0, z1, r0, r1 = r0, n = 12, o) => lathe(mat, x, y, z0, [[r0, 0], [r1, z1 - z0]], n, o);
export function ball(mat, x, y, z, rx, ry = rx, rz = rx, n = 12, o) {
  const m = Math.max(4, Math.round(n * 0.6)), v = [], f = [], id = (i, j) => i === 0 ? 0 : i === m ? 1 : 2 + (i - 1) * n + (j % n);
  v.push([x, y, z - rz], [x, y, z + rz]);
  for (let i = 1; i < m; i++) for (let j = 0; j < n; j++) { const a = Math.PI * i / m, b = 2 * Math.PI * j / n; v.push([x + rx * Math.sin(a) * Math.cos(b), y + ry * Math.sin(a) * Math.sin(b), z - rz * Math.cos(a)]); }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) f.push([id(i, j), id(i, j + 1), id(i + 1, j + 1), id(i + 1, j)].filter((e, k, a) => a.indexOf(e) === k));
  solid(mat, v, f, { crease: 80, ...o });
}
const sub = (a, b) => a.map((v, i) => v - b[i]), len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return a.map(v => v / l); };
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** A round bar through points. loop joins its ends. */
export function tube(mat, pts, r, n = 8, { loop = false, ...o } = {}) {
  const k = pts.length, v = [], f = [];
  const dir = i => unit(loop ? sub(pts[(i + 1) % k], pts[(i + k - 1) % k]) : sub(pts[Math.min(k - 1, i + 1)], pts[Math.max(0, i - 1)]));
  let d = dir(0), u = unit(crs(d, Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
  for (let i = 0; i < k; i++) {
    d = dir(i);
    const dot = u[0] * d[0] + u[1] * d[1] + u[2] * d[2];
    u = unit(u.map((c, q) => c - dot * d[q]));
    const w = crs(d, u), R = Array.isArray(r) ? r[i] : r;
    for (let j = 0; j < n; j++) { const a = 2 * Math.PI * j / n, c = Math.cos(a) * R, s = Math.sin(a) * R; v.push(pts[i].map((p, q) => p + u[q] * c + w[q] * s)); }
  }
  for (let i = 0; i < (loop ? k : k - 1); i++) for (let j = 0; j < n; j++) { const a = i * n, b = ((i + 1) % k) * n, j2 = (j + 1) % n; f.push([a + j, a + j2, b + j2, b + j]); }
  if (!loop) { f.push(Array.from({ length: n }, (_, j) => n - 1 - j)); f.push(Array.from({ length: n }, (_, j) => (k - 1) * n + j)); }
  solid(mat, v, f, { crease: 60, ...o });
}
/** A square bar between two points. */
export const bar = (mat, a, b, t, o) => tube(mat, [a, b], t * 0.707, 4, { crease: 10, ...o });
/** A round ring standing in the local xz plane (axis y), lying flat (axis z), or in yz (axis x). */
export function ringTube(mat, c, R, r, axis = 'z', a0 = 0, a1 = 360, n = 24, k = 6, o) {
  const loop = a1 - a0 >= 360, pts = [];
  for (let i = 0; i < (loop ? n : n + 1); i++) { const a = (a0 + (a1 - a0) * i / n) * D, p = R * Math.cos(a), q = R * Math.sin(a); pts.push(axis === 'z' ? [c[0] + p, c[1] + q, c[2]] : axis === 'y' ? [c[0] + p, c[1], c[2] + q] : [c[0], c[1] + p, c[2] + q]); }
  tube(mat, pts, r, k, { loop, ...o });
}
/** A wedge of a ring in plan, degrees a0..a1, from z0 to z1. */
export function sector(mat, r0, r1, a0, a1, z0, z1, o) {
  const n = Math.max(1, Math.ceil((a1 - a0) / 15)), p = [];
  for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * D; p.push([r1 * Math.cos(a), r1 * Math.sin(a)]); }
  for (let i = n; i >= 0; i--) { const a = (a0 + (a1 - a0) * i / n) * D; p.push([r0 * Math.cos(a), r0 * Math.sin(a)]); }
  prism(mat, p, z0, z1, 'z', o);
}
/** A flat plate x0..x1, y0..y1 with rectangular holes [x0,y0,x1,y1]. */
export function plate(mat, x0, y0, x1, y1, z0, z1, holes = [], o) {
  const ys = [...new Set([y0, y1, ...holes.flatMap(h => [h[1], h[3]])])].filter(y => y >= y0 && y <= y1).sort((a, b) => a - b);
  for (let i = 0; i + 1 < ys.length; i++) {
    const cut = holes.filter(h => h[1] < ys[i + 1] - 1e-6 && h[3] > ys[i] + 1e-6).sort((a, b) => a[0] - b[0]);
    let x = x0;
    for (const h of cut) { box(mat, x, ys[i], z0, Math.max(x, h[0]), ys[i + 1], z1, o); x = Math.max(x, h[2]); }
    box(mat, x, ys[i], z0, x1, ys[i + 1], z1, o);
  }
}
/** A flat wall whose bottom and top follow lo(u) and hi(u), built from slices. Used for gables with openings. */
export function slices(mat, us, lo, hi, y0, y1, o) {
  for (let i = 0; i + 1 < us.length; i++) {
    const a = us[i], b = us[i + 1], p = [[a, lo(a, 1)], [b, lo(b, -1)], [b, hi(b, -1)], [a, hi(a, 1)]].filter((q, k, l) => Math.hypot(q[0] - l[(k + 3) % 4][0], q[1] - l[(k + 3) % 4][1]) > 1e-4);
    if (p.length < 3 || (p[0][1] >= hi(a, 1) - 1e-4 && lo(b, -1) >= hi(b, -1) - 1e-4)) continue;
    prism(mat, p, y0, y1, 'y', o);
  }
}
export const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
