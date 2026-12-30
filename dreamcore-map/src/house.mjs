// The mansion: basement -7, ground 0, first +5, second +10, attic +15, and three towers.
import { zone, at, tilt, box, block, prism, lathe, cyl, ball, tube, bar, ringTube, sector, plate, slices, range, rng, marker, light, toWorld } from './lib.mjs';
import * as P from './props.mjs';
const no = { col: false }, D = Math.PI / 180;

// ---------- openings: every door and window, by the wall line it lies on ----------
// line 'x': the wall runs along x at y = c. line 'y': it runs along y at x = c. u is the opening's middle along the wall.
export const openings = [];
const open = (line, c, u, w, z0, z1, o = {}) => openings.push({ line, c, u, w, z0, z1, arch: true, ...o });
const door = (line, c, u, z, o = {}) => open(line, c, u, o.w ?? 1.7, z, z + (o.h ?? 3), { kind: 'door', ...o });
const win = (line, c, u, z, o = {}) => open(line, c, u, o.w ?? 1.7, z + (o.sill ?? 1), z + (o.top ?? 3.7), { kind: 'window', ...o });

/** A wall from u0 to u1 along local x, t thick toward local +y, with the openings cut out. */
function wall(mat, u0, u1, z0, z1, t, ops, o) {
  const us = [...new Set([u0, u1, ...ops.flatMap(q => [q.u - q.w / 2, q.u + q.w / 2])])].filter(u => u >= u0 - 1e-6 && u <= u1 + 1e-6).sort((a, b) => a - b);
  for (let i = 0; i + 1 < us.length; i++) {
    const a = us[i], b = us[i + 1]; if (b - a < 1e-4) continue;
    let z = z0;
    for (const q of ops.filter(q => q.u - q.w / 2 < b - 1e-6 && q.u + q.w / 2 > a + 1e-6).sort((p, r) => p.z0 - r.z0)) { box(mat, a, 0, z, b, t, Math.min(q.z0, z1), o); z = Math.max(z, q.z1); }
    box(mat, a, 0, z, b, t, z1, o);
  }
  for (const q of ops) if (q.arch && q.z1 <= z1) for (const s of [-1, 1]) prism(mat, spandrel(q, s), 0, t, 'y', o);
}
const spandrel = (q, s) => { const r = q.w / 2, k = Math.min(r, 1.2), n = 5; return [[q.u + s * r, q.z1], [q.u + s * r, q.z1 - k], ...range(n, i => { const a = Math.PI / 2 * (i + 1) / n; return [q.u + s * r * Math.cos(a), q.z1 - k + k * Math.sin(a)]; })].slice(0, -1).concat([[q.u, q.z1]]); };
/** Trim, glass and door leaves, drawn once for each opening. t0..t1 is the wall's depth in local y. */
function dress(q, t0, t1) {
  const r = q.w / 2, k = q.arch ? Math.min(r, 1.2) : 0, n = 8, e = q.kind === 'door' ? .16 : .13;
  const curve = d => [[-r - d, q.z0], ...(q.arch ? range(n + 1, i => { const a = Math.PI * (1 - i / n); return [(r + d) * Math.cos(a), q.z1 - k + (k + d) * Math.sin(a)]; }) : [[-r - d, q.z1 + d], [r + d, q.z1 + d]]), [r + d, q.z0]].map(p => [p[0] + q.u, p[1]]);
  const inn = curve(-.015), out = curve(e);
  for (const [a, b, back] of [[t0 - .05, t0 + .02, 1], [t1 - .02, t1 + .05, 0]]) for (let i = 0; i + 1 < inn.length; i++) prism(q.frame ?? 'trim', [inn[i], inn[i + 1], out[i + 1], out[i]], a, b, 'y', { col: false, hidden: k => k < 4 ? k % 2 === back : k === 5 || k === 7 });
  if (q.kind === 'window') {
    const m = (t0 + t1) / 2; box('trim', q.u - r - .2, t0 - .2, q.z0 - .12, q.u + r + .2, t1 + .12, q.z0, no);
    prism('glass', curve(-.01), m - .015, m + .015, 'y'); box('trim', q.u - .035, m - .035, q.z0, q.u + .035, m + .035, q.z1, no); for (const f of [.36, .68]) box('trim', q.u - r, m - .03, q.z0 + (q.z1 - q.z0) * f - .03, q.u + r, m + .03, q.z0 + (q.z1 - q.z0) * f + .03, no);
    if (q.shutter) for (const s of [-1, 1]) { const x = q.u + s * (r + .5), h = q.z1 - k * .6; box(q.shutter, x - .34, t0 - .1, q.z0, x + .34, t0 - .02, h, no); for (let z = q.z0 + .15; z < h - .15; z += .22) box('trim', x - .26, t0 - .125, z, x + .26, t0 - .1, z + .06, no); }
    if (q.box) { box('wood', q.u - r, t0 - .5, q.z0 - .42, q.u + r, t0 - .12, q.z0 - .1, no); for (let i = 0; i < 5; i++) { ball('hedge', q.u - r + .2 + i * (q.w - .4) / 4, t0 - .3, q.z0 - .05, .2, .18, .16, 7, no); ball(['pink', 'yellow', 'petal'][i % 3], q.u - r + .2 + i * (q.w - .4) / 4, t0 - .36, q.z0 + .1, .1, .1, .09, 7, no); } }
  } else if (q.leaf) at(q.u - r, q.inward ? t1 + .05 : t0 - .05, q.z0, q.inward ? 168 : -168, () => P.doorLeaf(q.w, q.z1 - q.z0 - k * .55, q.leaf));
}

const onWall = (line, c, z0, z1, a, b) => openings.filter(q => q.line === line && Math.abs(q.c - c) < .31 && q.z1 > z0 + .01 && q.z0 < z1 - .01 && q.u > a && q.u < b);
export const rooms = [];
/** One room: its own floor, ceiling and wallpapered inner walls, each opening cut through. */
function room(name, x0, y0, x1, y1, z, o) {
  const h = o.h ?? 4.5, t = .15, skirt = o.skirt ?? 'trim';
  rooms.push({ name, box: [x0, y0, z, x1, y1, z + h] });
  marker('room', 'ROOM_' + name, [(x0 + x1) / 2, (y0 + y1) / 2, z], { size: [x1 - x0, y1 - y0, h] });
  zone('house_' + (z < -1 ? 'basement' : z < 4 ? 'ground' : z < 9 ? 'first' : z < 14 ? 'second' : 'attic'), () => {
    plate(o.floor, x0, y0, x1, y1, z - .3, z, o.holes); if (o.ceil !== null) plate(o.ceil ?? 'ceiling', x0, y0, x1, y1, z + h, z + h + .2, o.up);
    const sides = [[x0, y0, 0, 'x', y0, x0, x1, 1], [x1, y0, 90, 'y', x1, y0, y1, 1], [x1, y1, 180, 'x', y1, x0, x1, -1], [x0, y1, 270, 'y', x0, y0, y1, -1]];
    for (const [x, y, a, line, c, u0, u1, dir] of sides) at(x, y, 0, a, () => {
      const ops = onWall(line, c, z, z + h, u0, u1).map(q => ({ ...q, u: dir > 0 ? q.u - u0 : u1 - q.u })), L = u1 - u0;
      wall(o.wall, 0, L, z, z + h, t, ops);
      const gaps = ops.filter(q => q.z0 < z + .2).sort((p, q) => p.u - q.u); let u = 0; for (const q of [...gaps, { u: L + 9, w: 18 }]) { box(skirt, u, t, z, Math.min(L, q.u - q.w / 2 - .16), t + .04, z + .22, no); u = q.u + q.w / 2 + .16; }
      box(skirt, 0, t, z + h - .16, L, t + .1, z + h, no);
    });
    if (o.fill) at((x0 + x1) / 2, (y0 + y1) / 2, z, 0, () => o.fill((x1 - x0) / 2, (y1 - y0) / 2, h));
  });
}
/** Outside cladding along a line, .3 thick on the outer side. */
function facade(mat, line, c, u0, u1, z0, z1, out) {
  const ops = onWall(line, c, z0, z1, u0, u1), rot = line === 'x' ? (out < 0 ? 0 : 180) : (out > 0 ? 90 : 270), fwd = rot === 0 || rot === 90;
  const org = line === 'x' ? [fwd ? u0 : u1, c + out * .3] : [c + out * .3, fwd ? u0 : u1];
  at(org[0], org[1], 0, rot, () => {
    const q2 = ops.map(q => ({ ...q, u: fwd ? q.u - u0 : u1 - q.u })), L = u1 - u0; wall(mat, 0, L, z0, z1, .3, q2);
    for (const q of q2) dress(q, 0, .45);
    box('brick', 0, -.12, z0, L, 0, Math.min(z1, -.02)); for (let z = 5; z < z1; z += 5) if (z > z0) { box('trim', 0, -.16, z - .5, L, 0, z - .15, no); box('trim', 0, -.26, z - .18, L, 0, z - .06, no); }
    box('trim', 0, -.5, z1 - .22, L, .02, z1, no); box('trim', 0, -.3, z1 - .5, L, 0, z1 - .22, no); for (let i = 0; i < L / .9; i++) box('trim', i * .9 + .3, -.42, z1 - .5, i * .9 + .5, 0, z1 - .2, no);
  });
}
/** Interior doors get their trim here, since no facade passes them. */
function dressInside() { for (const q of openings) { if (q.outside) continue; const z = q.z0 < -1 ? 'basement' : q.z0 < 4 ? 'ground' : q.z0 < 9 ? 'first' : q.z0 < 14 ? 'second' : 'attic'; zone('house_' + z, () => q.line === 'x' ? at(0, q.c, 0, 0, () => dress(q, -.15, .15)) : at(q.c, 0, 0, 90, () => dress(q, -.15, .15))); } }

/** Winding stairs round (0,0). Level landings face the angle `face`; flights climb anticlockwise. */
function spiral(levels, face, r0, r1, mat, top) {
  const half = 30; cyl('marble', 0, 0, levels[0] - .3, top ?? levels.at(-1) + 1.1, r0, r0, 16);
  levels.forEach((z, i) => {
    sector('checker', r0 - .05, r1, face - half, face + half, z - .3, z);
    if (i === levels.length - 1) return;
    const rise = levels[i + 1] - z, n = Math.round(rise / .2), a = (360 - 2 * half) / (n - 1);
    for (let k = 1; k < n; k++) { const s = face + half + (k - 1) * a, h = z + k * rise / n; sector(mat, r0 - .05, r1, s, s + a, h - .32, h); }
    for (let k = 0; k < n; k += 3) { const s = (face + half + (k + .5) * a) * D; cyl('gold', (r0 + .5) * Math.cos(s), (r0 + .5) * Math.sin(s), z + k * rise / n, z + k * rise / n + 1.15, .025, .025, 5, no); }
    tube('gold', range(17, k => { const s = (face + half + k / 16 * (360 - 2 * half)) * D; return [(r0 + .5) * Math.cos(s), (r0 + .5) * Math.sin(s), z + k / 16 * rise + 1.1]; }), .045, 6, no);
  });
}
/** An eight-sided tower whose middle is (0,0). doors: levels with a doorway in the side that looks toward `face`. */
export const APO = 7.4;
function tower(zMin, zMax, face, doors, inner, outer, seed) {
  const R = APO / Math.cos(22.5 * D), r = rng(seed);
  for (let i = 0; i < 8; i++) {
    const n = i * 45, a = (n - 22.5) * D, side = 2 * R * Math.sin(22.5 * D);
    at(R * Math.cos(a), R * Math.sin(a), 0, n + 90, () => {
      const ops = n === (face + 360) % 360 ? doors.map(z => ({ u: side / 2, w: 2, z0: z, z1: z + 3.1, arch: true, kind: 'door' })) : range(Math.floor((zMax - Math.max(0, zMin)) / 5), k => ({ u: side / 2, w: 1.3, z0: Math.max(0, zMin) + k * 5 + 1.4, z1: Math.max(0, zMin) + k * 5 + 4, arch: true, kind: 'window', shutter: null })).filter(() => i % 2 === 0 || r() < .5);
      wall(outer, 0, side, Math.max(zMin, -.8), zMax, .3, ops.filter(q => q.z0 > -1)); at(0, .3, 0, 0, () => wall(inner, -.13, side + .13, zMin, zMax, .3, ops)); for (const q of ops) dress(q, 0, .6);
      box('brick', 0, -.12, Math.max(zMin, -.8), side, 0, -.02);
      for (let z = 5; z <= zMax; z += 5) { box('trim', -.08, -.18, z - .45, side + .08, 0, z - .15, no); }
      box('trim', -.2, -.5, zMax - .3, side + .2, 0, zMax, no);
    });
    cyl('trim', R * Math.cos(a), R * Math.sin(a), Math.max(zMin, -.8), zMax, .34, .34, 8, no);
  }
  plate('checker', -APO + .3, -APO + .3, APO - .3, APO - .3, zMin - .4, zMin - .02); // floor under the stairs
}
const spire = (r, z, h, mat, n = 8) => { lathe(mat, 0, 0, z, [[r + .9, -.5], [r + 1, -.3], [r * .62, h * .32], [r * .36, h * .62], [.12, h]], n, { crease: 20 }); ball('gold', 0, 0, z + h + .2, .4, .4, .4, 12); cyl('gold', 0, 0, z + h, z + h + 2.4, .07, .03, 6); at(0, 0, z + h + 2.6, 0, () => prism('gold', P.starShape(.7), -.07, .07, 'y')); };
/** A lookout floor at height z on top of a spiral, open above the last steps, with a rail. */
function lookout(z, face, mat) {
  sector(mat, 1, APO - .6, face - 30, face + 180, z - .3, z);
  for (const a of [face + 180]) at(0, 0, z, a, () => at(1.1, 0, 0, 0, () => P.balustrade(APO - 1.8, 1, 'trim', .5)));
}

export function buildHouse() {
  // ---------- doors ----------
  door('x', 0, 0, 0, { w: 3.6, h: 4.2, outside: true, leaf: null }); door('x', 0, 0, 5, { w: 2.4, h: 3.4, outside: true });
  for (const [z, rooms6] of [[0, 1], [5, 1]]) for (const s of [-1, 1]) for (const u of [6, 18]) door('y', s * 10, u, z, { leaf: P.pick(rng(z * 9 + u + s * 3)), inward: s > 0 });
  for (const u of [-7, 7]) door('x', 24, u, 0, { w: 2.2, h: 3.4 }); for (const u of [-15, 15]) door('x', 24, u, 0, { leaf: 'yellow' });
  door('x', 12, -15, 0, { leaf: 'blue' }); door('x', 24, 0, 5, { w: 3, h: 3.6 }); door('x', 24, 0, 10, { w: 3, h: 3.6 });
  for (const s of [-1, 1]) door('y', s * 10, 12, 10, { w: 2, h: 3.2 });
  const colors = ['pink', 'mint', 'yellow', 'purple', 'red', 'blue', 'orange', 'green'];
  let k = 0; for (const z of [0, 5]) for (const u of [-41, -27, 27, 41]) { door('x', 24, u, z, { leaf: colors[k++ % 8] }); door('x', 28, u, z, { leaf: colors[(k + 3) % 8], inward: true }); }
  for (const z of [0, 5, 10]) { for (const u of [-13, 13]) door('x', 28, u, z, { leaf: colors[k++ % 8], inward: true }); door('x', 28, 0, z, { w: 3, h: 3.6 }); }
  for (const z of [0, 5, 10, 15]) door('x', 40, 0, z, { w: 2, h: 3.1, outside: true }); door('x', 40, 0, -7, { w: 2, h: 3.1 });
  for (const s of [-1, 1]) { for (const z of [0, 5]) door('y', s * 48, 26, z, { w: 2, h: 3.1, outside: true }); door('y', s * 20, 26, 10, { w: 2, h: 3.1, outside: true }); for (const u of [14, 20, 26]) door('y', s * 18, u, -7, { w: 4, h: 3.8 }); }
  door('x', 40, -13, 0, { outside: true }); door('x', 34, 41, 0, { outside: true });
  // ---------- windows ----------
  const sh = ['purple', 'mint', 'blue'];
  for (const z of [0, 5, 10]) { for (const u of [-17.2, -12.8, 12.8, 17.2]) win('x', 0, u, z, { outside: true, shutter: sh[z / 5], box: z === 5 }); for (const u of [-6.4, 6.4]) win('x', 0, u, z, { w: 2.4, outside: true, top: 4 }); for (const u of [-17, -9, 9, 17]) win('x', 40, u, z, { outside: true, shutter: sh[z / 5] }); }
  win('x', 0, 0, 10, { w: 3.4, top: 4.1, outside: true });
  for (const s of [-1, 1]) {
    for (const z of [0, 5, 10]) for (const u of [3, 37]) win('y', s * 20, u, z, { outside: true, shutter: sh[z / 5] }); for (const u of [9, 14, 19]) win('y', s * 20, u, 10, { outside: true });
    for (const z of [0, 5]) { for (const u of [23.5, 27, 30.5, 37.5, 41, 44.5]) { win('x', 6, s * u, z, { outside: true, shutter: sh[(z / 5 + 1) % 3], box: z === 5 }); if (!(z === 0 && u === 41 && s > 0)) win('x', 34, s * u, z, { outside: true, shutter: sh[(z / 5 + 1) % 3] }); } for (const u of [10, 14.5]) win('y', s * 48, u, z, { outside: true, shutter: 'pink' }); }
  }
  ground(); first(); second(); basement(); attic(); dressInside(); shell(); towers();
}

const spin = (n, r, f, a0 = 0) => { for (let i = 0; i < n; i++) at(0, 0, 0, a0 + i * 360 / n, () => at(r, 0, 0, 0, () => f(i))); };
const lamps = (hx, hy, h, mat, nx = 1, ny = 1) => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) at((i + .5) / nx * 2 * hx - hx, (j + .5) / ny * 2 * hy - hy, h, 0, () => P.pendant(1, mat)); };
const longHall = (z, wallM, rug) => (hx, hy, h) => { // a corridor that does not seem to end
  box(rug, -hx + .3, -.9, 0, hx - .3, .9, .015, no); const n = Math.round(hx / 3.2);
  for (let i = 0; i < n; i++) { const x = -hx + (i + .5) * 2 * hx / n; at(x, 0, h, 0, () => P.pendant(.5, i % 2 ? 'pink' : 'yellow')); }
  for (let x = -hx + 4; x < hx - 2; x += 8) for (const s of [-1, 1]) if (![7, 13, 15, 27, 41, 0].some(q => Math.abs(Math.abs(x) - q) < 2.1)) { at(x, s * (hy - .2), 1.5, s > 0 ? 0 : 180, () => { box('gold', -.6, -.03, 0, .6, .04, 1.5, no); box(['wall_sky', 'tv', 'wall_red'][Math.abs(Math.round(x)) % 3], -.5, -.045, .1, .5, -.03, 1.4, no); }); }
};

function ground() {
  room('grand_hall', -10, 0, 10, 24, 0, { h: 14.5, floor: 'checker', wall: 'wall_pink', fill: (hx, hy, h) => {
    at(0, 0, h, 0, () => P.chandelier(3.2, 2.6)); for (const [x, y, d] of [[-5, -5, 3], [5, -4, 4.4], [-4, 5, 5], [4.5, 4, 2.5], [0, -7, 5.5], [-6, 0, 6.5], [6, 1, 7.5]]) at(x, y, h, x * 9, () => P.hangingStar(d, .5));
    // grand staircase: 25 steps of .2, up to the first gallery
    at(0, 1.9, 0, 0, () => { for (let i = 0; i < 25; i++) { box('marble', -2.5, i * .3, Math.max(0, i * .2 - .5), 2.5, 7.52, (i + 1) * .2 - .0); box('carpet', -1.5, i * .3 - .01, (i + 1) * .2 - .02, 1.5, (i + 1) * .3, (i + 1) * .2 + .012, no); }
      for (const s of [-1, 1]) { prism('trim', [[0, .95], [7.5, 5.95], [7.5, 6.1], [0, 1.1]], s * 2.35 - .09, s * 2.35 + .09, 'x'); for (let i = 0; i < 25; i++) lathe('trim', s * 2.35, i * .3 + .15, (i + 1) * .2, [[.05, 0], [.07, .3], [.03, .6], [.05, .88]], 6, no); lathe('gold', s * 2.35, -.25, 0, [[.25, 0], [.18, .3], [.18, 1.2], [.28, 1.35], [0, 1.4]], 12); at(s * 2.35, -.25, 1.65, 0, () => P.eye(.32, s > 0 ? 'purple' : 'mint')); } });
    // galleries
    for (const z of [5, 10]) { const y1 = z === 5 ? 9.4 : 9.4; plate('wood', -hx, -hy, hx, hy, z - .3, z, [[-7.4, -9.4, 7.4, y1]]); plate('ceiling', -hx, -hy, hx, hy, z - .42, z - .3, [[-7.4, -9.4, 7.4, y1]]);
      at(-7.4, -9.4, z, 0, () => P.balustrade(14.8)); for (const x of [-7.4, 7.4]) at(x, -9.4, z, 90, () => P.balustrade(18.8)); if (z === 5) for (const x of [-7.4, 2.5]) at(x, y1, z, 0, () => P.balustrade(4.9)); else at(-7.4, y1, z, 0, () => P.balustrade(14.8));
      for (const x of [-7.4, 7.4]) for (const y of [-9.4, 0, 9.4]) at(x, y, z - 5, 0, () => P.column(4.6, .24)); }
    for (const x of [-8.6, 8.6]) { at(x, -10.6, 0, 0, () => P.lollipopTree(3, 3)); at(x, -10.6, 0, 0, () => cyl('mint', 0, 0, 0, .7, .4, .5, 12)); }
  } });
  room('tea_room', -20, 0, -10, 12, 0, { floor: 'wood', wall: 'wall_mint', fill: (hx, hy, h) => { P.roundTable(1.3); spin(6, 2, () => at(0, 0, 0, -90, () => P.chair('pink'))); at(0, 0, .74, 0, () => { P.cake(.6); spin(6, .95, i => { lathe('white', 0, 0, 0, [[.05, 0], [.1, .12], [.085, .12], [0, .03]], 10, no); ball(P.pick(rng(i)), -.2, .16, .07, .08, .08, .07, 8, no); }); }); lamps(hx, hy, h, 'mint', 1, 2); at(-3.6, 4.9, 0, 0, () => P.teddy(1.5)); at(0, 0, h, 0, () => P.hangingStar(1.2)); for (const y of [-3, 3]) at(-1.9 + hx, y, 0, 0, () => 0); at(-4.4, 0, 0, 90, () => P.shelf(2.6, 2.6)); } });
  room('phone_room', -20, 12, -10, 24, 0, { floor: 'checker_blue', wall: 'wall_red', fill: (hx, hy, h) => { const r = rng(5); at(-.2, .4, 0, 25, () => { cyl('marble', 0, 0, 0, .3, 2, 2, 24); at(0, 0, .3, 0, () => P.rotaryPhone(5, 'pink')); }); for (let i = 0; i < 9; i++) { const x = -4.2 + 8.4 * (i % 5) / 4, y = i < 5 ? 5 : -5; if (Math.abs(x) < 1.6 && y < 0) continue; at(x, y, 0, y > 0 ? 0 : 180, () => { P.roundTable(.35, .9, 'gold'); at(0, 0, .9, 0, () => P.rotaryPhone(1, P.pick(r))); }); } lamps(hx, hy, h, 'red', 2, 2); } });
  room('static_room', 10, 0, 20, 12, 0, { floor: 'carpet', wall: 'wall_lilac', fill: (hx, hy, h) => { const r = rng(8); for (let i = 0; i < 6; i++) for (let j = 0; j < 4 - (i % 2); j++) at(3.9 + (j % 2) * .1, -4.6 + i * 1.8, j * 1.02, 90 + 180 + (r() - .5) * 14, () => P.crt(1.15, P.pick(r, ['cream', 'pink', 'mint', 'purple']))); at(-1.4, 0, 0, 90, () => P.sofa('pink', 3)); at(-1.4, 3.4, 0, 0, () => P.floorLamp('purple')); at(1.3, 0, 0, 0, () => { P.table(.8, 1.4, .45); }); light(3, 0, 2, '#9fd8ff', 9); } });
  room('mirror_room', 10, 12, 20, 24, 0, { floor: 'checker_blue', wall: 'wall_sky', fill: (hx, hy, h) => { for (let i = 0; i < 7; i++) { const a = 30 + i * 50; if (i === 3) continue; at(3.4 * Math.cos(a * D), 3.9 * Math.sin(a * D), 0, a + 90 + 180, () => P.mirrorStand(1.1, 2.6)); } at(0, 0, 0, 0, () => { cyl('marble', 0, 0, 0, .4, .9, .9, 20); at(0, 0, 1.5, 0, () => P.eye(.8, 'pink')); }); lamps(hx, hy, h, 'white', 2, 2); } });
  room('long_corridor', -48, 24, 48, 28, 0, { floor: 'wood', wall: 'wall_yellow', fill: longHall(0, 'wall_yellow', 'carpet') });
  room('kitchen', -20, 28, -6, 40, 0, { floor: 'checker', wall: 'wall_mint', fill: (hx, hy, h) => { for (let i = 0; i < 6; i++) { const x = -hx + .8 + i * 1.0; box('mint', x - .49, hy - .8, 0, x + .49, hy - .18, .9); ball('gold', x, hy - .84, .72, .04, .04, .04, 6, no); } box('marble', -hx + .2, hy - .85, .9, -hx + 6.4, hy - .16, .97); at(-hx + 1.8, hy - .5, .97, 0, () => { for (const x of [-.25, .25]) for (const y of [-.15, .15]) cyl('black', x, y, 0, .02, .1, .1, 12); lathe('red', -.25, -.15, .02, [[.16, 0], [.18, .2], [.05, .3], [0, .34]], 12); }); box('pink', hx - 1.3, hy - 1, 0, hx - .3, hy - .2, 2.1); box('chrome', hx - 1.22, hy - 1.06, 1, hx - 1.17, hy - 1, 1.7); at(.5, -1.2, 0, 0, () => { box('white', -2, -.7, 0, 2, .7, .92); box('marble', -2.15, -.85, .92, 2.15, .85, 1); at(1, 0, 1, 0, () => P.cake(.7)); at(-1, 0, 1, 20, () => P.duck(.5)); for (const x of [-1.2, 0, 1.2]) at(x, -1.3, 0, 0, () => { cyl('chrome', 0, 0, 0, .65, .04, .04, 8); cyl('red', 0, 0, .62, .74, .22, .22, 14); }); }); for (let i = 0; i < 9; i++) at(-5.4 + i * 1.35, -1.2 + Math.sin(i * 2) * 1.6, h, i * 40, () => P.hangingStar(.7 + .5 * (i % 3), .22, i % 2 ? 'gold' : 'pink')); lamps(hx, hy, h, 'yellow', 2, 1); } });
  room('clock_lobby', -6, 28, 6, 40, 0, { floor: 'marble', wall: 'wall_lilac', fill: (hx, hy, h) => { for (const s of [-1, 1]) { at(s * 4.6, 0, 0, 0, () => P.column(4.5)); at(s * 4.6, 4.4, 0, 0, () => P.column(4.5)); at(s * 4.6, -4.4, 0, 0, () => P.column(4.5)); at(s * 5.8, 2.2, 2.4, s > 0 ? -90 : 90, () => at(0, 0, 0, 0, () => P.clockFace(.8, true, 3 + s, 20 + s * 10))); } lamps(hx, hy, h, 'purple'); } });
  room('dining_hall', 6, 28, 20, 40, 0, { floor: 'wood_dark', wall: 'wall_red', fill: (hx, hy, h) => { at(0, .4, 0, 0, () => { P.table(9, 1.6, .78, 'wood_dark'); box('white', -4.3, -.82, .78, 4.3, .82, .8); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) at(-3.8 + i * 1.27, s * 1.25, 0, s > 0 ? 0 : 180, () => P.chair('gold', 1.4)); for (let i = 0; i < 7; i++) { const x = -3.8 + i * 1.27; for (const s of [-1, 1]) lathe('white', x, s * .55, .8, [[.1, 0], [.2, .025], [0, .012]], 14, no); if (i % 2) { cyl('cream', x, 0, .8, 1.15, .03, .03, 6, no); ball('lamp', x, 0, 1.2, .03, .03, .05, 6); } } at(0, 0, .8, 0, () => P.cake(.9)); }); at(-3.4, .4, h, 0, () => P.chandelier(.9, .8)); at(3.4, .4, h, 0, () => P.chandelier(.9, .8)); at(5.6, -4.4, 0, 0, () => P.floorLamp('red')); } });
  const pit = [-4, -4.5, 4, 4.5];
  room('ball_pit', -48, 6, -34, 24, 0, { floor: 'checker_blue', wall: 'wall_sky', holes: [[-45, 10.5, -37, 19.5]], fill: (hx, hy, h) => { basin('pool_floor', ...pit, 1.2, 'mint'); const r = rng(12); for (let i = 0; i < 300; i++) ball(P.pick(r), pit[0] + .4 + r() * 7.2, pit[1] + .4 + r() * 6.9, -1.05 + r() * .8, .2, .2, .2, 7, no); at(5.2, 6.3, 0, 0, () => P.blocks(3)); at(-5.8, 6.8, 0, -30, () => P.teddy(2, 'pink')); at(5.4, -6, 0, 40, () => P.duck(1.8)); lamps(hx, hy, h, 'blue', 2, 3); } });
  room('playroom', -34, 6, -20, 24, 0, { floor: 'carpet_blue', wall: 'wall_yellow', fill: (hx, hy, h) => { const r = rng(20); at(-3.6, 1.5, 0, 0, () => P.slide(2.4, 'pink')); at(3.6, 3, 0, -35, () => P.rockingHorse()); at(5.2, -1, 0, 20, () => P.rockingHorse('mint')); for (let i = 0; i < 5; i++) at(-1 + r() * 6, -7 + r() * 5, 0, r() * 90, () => P.blocks(i + 40)); at(1.5, -.5, 0, -10, () => P.teddy(2.6, 'purple')); for (let i = 0; i < 8; i++) at(-6 + r() * 12, 6 + r() * 1.6, 0, 0, () => P.balloon(P.pick(r), 1.6 + r() * 1.4)); at(6.3, 6, 0, -90, () => P.shelf(2.4, 2.2)); lamps(hx, hy, h, 'yellow', 2, 3); } });
  room('laundry', -48, 28, -34, 34, 0, { floor: 'pool_tile', wall: 'wall_lilac', fill: (hx, hy, h) => { for (let i = 0; i < 9; i++) { at(-6.1 + i * 1.5, hy - .55, 0, 0, () => P.washer()); if (i % 2) at(-6.1 + i * 1.5, hy - .55, .97, 0, () => P.washer()); } for (let i = 0; i < 6; i++) box(P.pick(rng(i + 3)), -5.6 + i * .9, -1.2, 2.5, -4.9 + i * .9, -1.17, 3.4, no); tube('white', [[-hx + .2, -1.18, 3.42], [0, -1.18, 3.38], [hx - .2, -1.18, 3.42]], .012, 4, no); at(4.6, -.6, 0, 90, () => P.bench('mint')); lamps(hx, hy, h, 'white', 3, 1); } });
  room('nursery', -34, 28, -20, 34, 0, { floor: 'carpet_blue', wall: 'wall_night', fill: (hx, hy, h) => { for (let i = 0; i < 4; i++) at(-5.4 + i * 1.9, 1.5, 0, 0, () => P.bed(['mint', 'pink', 'yellow', 'blue'][i], .9)); at(4.4, .4, 0, 20, () => P.rockingHorse('pink')); at(6, 2, 0, 0, () => P.floorLamp('yellow')); for (let i = 0; i < 14; i++) at(-6 + i * .92, Math.sin(i * 1.7) * 2, h, i * 33, () => P.hangingStar(.5 + .4 * (i % 4), .2)); light(0, 0, 3.6, '#c8c0ff', 8); } });
  room('indoor_pool', 20, 6, 48, 24, 0, { floor: 'pool_tile', wall: 'pool_tile', skirt: 'pool_floor', holes: [[24, 9.5, 44, 20.5]], fill: (hx, hy, h) => { basin('pool_floor', -10, -5.5, 10, 5.5, 1.6, 'pool_tile'); box('water', -10, -5.5, -.42, 10, 5.5, -.3); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) at(-11.2 + i * 4.48, s * 6.6, 0, 0, () => P.column(4.5, .26, 'pool_tile')); at(-5, 1.5, -.42, 60, () => P.duck(2)); at(4, -2, -.42, -40, () => P.duck(1.1)); at(1, 3, -.42, 10, () => P.duck(.7)); ringTube('pink', [6, 2.6, -.25], .55, .2, 'z', 0, 360, 20, 8, no); ringTube('yellow', [-2, -3, -.25], .5, .18, 'z', 0, 360, 20, 8, no); at(12.6, 0, 0, 90, () => { box('blue', -.4, -.3, .8, .4, 3.6, .9); for (const y of [1.6, 3.2]) for (const x of [-.3, .3]) cyl('chrome', x, y, 0, .8, .05, .05, 6); }); lamps(hx, hy, h, 'white', 5, 2); } });
  room('changing_room', 20, 28, 34, 34, 0, { floor: 'pool_tile', wall: 'wall_mint', fill: (hx, hy, h) => { for (let i = 0; i < 12; i++) { const x = -5.6 + i * .8; box(['pink', 'mint', 'yellow'][i % 3], x - .38, hy - .7, 0, x + .38, hy - .18, 2.1); ball('gold', x + .24, hy - .73, 1.1, .04, .04, .04, 6, no); } at(-2, 0, 0, 0, () => P.bench('blue')); at(2, 0, 0, 0, () => P.bench('blue')); at(5.8, 1.8, 0, 0, () => P.mirrorStand()); lamps(hx, hy, h, 'blue', 2, 1); } });
  room('greenhouse', 34, 28, 48, 34, 0, { floor: 'grass', wall: 'wall_sky', fill: (hx, hy, h) => { const r = rng(31); for (let i = 0; i < 26; i++) { const x = -6.4 + r() * 12.8, y = (r() < .5 ? -1 : 1) * (1.3 + r() * 1.2); if (Math.abs(x) < 1.5) continue; at(x, y, 0, r() * 360, () => r() < .3 ? P.mushroom(.7 + r(), P.pick(r)) : P.flower(1 + r() * 1.8, P.pick(r, ['petal', 'pink', 'yellow', 'purple']))); } lamps(hx, hy, h, 'green', 3, 1); } });
}
/** A sunken floor: x0..y1 in the room's axes, d deep, with corner steps out of it. */
function basin(mat, x0, y0, x1, y1, d, edge) {
  box(mat, x0 - .3, y0 - .3, -d - .3, x1 + .3, y1 + .3, -d); box(mat, x0 - .3, y0 - .3, -d, x0, y1 + .3, -.3); box(mat, x1, y0 - .3, -d, x1 + .3, y1 + .3, -.3); box(mat, x0, y0 - .3, -d, x1, y0, -.3); box(mat, x0, y1, -d, x1, y1 + .3, -.3);
  const n = Math.ceil(d / .22); for (let i = 1; i < n; i++) { box(edge, x1 - .3 * i, y1 - 2.2, -d, x1 - .3 * (i - 1), y1, -d * i / n); box(edge, x0 + .3 * (i - 1), y0, -d, x0 + .3 * i, y0 + 2.2, -d * i / n); }
  for (const [a, b, c, e] of [[x0 - .25, y0 - .25, x1 + .25, y0], [x0 - .25, y1, x1 + .25, y1 + .25], [x0 - .25, y0, x0, y1], [x1, y0, x1 + .25, y1]]) box(edge, a, b, 0, c, e, .04);
}

function first() {
  room('cloud_bedroom', -20, 0, -10, 12, 5, { floor: 'carpet_blue', wall: 'wall_sky', fill: (hx, hy, h) => { at(-1.4, 4.2, 0, 0, () => P.bed('blue', 2.2, 'cream')); at(1, 4.9, 0, 0, () => P.floorLamp('blue')); for (const [x, y, s, w] of [[-2.6, -3, 1, 2.4], [1.6, 1, 2, 2], [-2, 1.4, 3, 1.8]]) at(x, y, h - 1.1, 0, () => P.cloud(s, w)); at(-4.2, -1.2, 0, 90, () => P.shelf(2, 2.4)); at(2.8, -4.4, 0, 30, () => P.teddy(1.3, 'mint')); lamps(hx, hy, h, 'white'); } });
  room('library', -20, 12, -10, 24, 5, { floor: 'wood_dark', wall: 'wall_mint', fill: (hx, hy, h) => { for (let i = 0; i < 3; i++) at(-3.1 + i * 2.95, 5.5, 0, 0, () => P.shelf(2.8, 4)); for (const y of [-3.7, -.2, 3.1]) at(-4.5, y, 0, 90, () => P.shelf(2.8, 4)); for (const y of [-2, 1]) at(-.6, y, 0, 0, () => { P.shelf(3.4, 2.4); at(0, .42, 0, 180, () => P.shelf(3.4, 2.4)); }); at(1.6, -4.4, 0, 0, () => P.sofa('red', 2)); at(0, -4.5, 0, 0, () => P.floorLamp('yellow')); lamps(hx, hy, h, 'yellow', 1, 3); } });
  room('music_room', 10, 0, 20, 12, 5, { floor: 'wood', wall: 'wall_lilac', fill: (hx, hy, h) => { at(.8, .8, 0, 25, () => P.piano()); for (let i = 0; i < 11; i++) { const a = i * .8, x = Math.cos(a) * 3, y = Math.sin(a) * 3.6; at(x, y, 1.6 + (i % 4) * .6, i * 40, () => { ball('black', 0, 0, 0, .16, .08, .12, 8, no); box('black', .12, -.02, 0, .16, .02, .7, no); if (i % 2) prism('black', [[.14, .7], [.4, .5], [.4, .38], [.14, .55]], -.02, .02, 'y', no); }); } at(-3.6, 4.6, 0, 0, () => P.floorLamp('pink')); lamps(hx, hy, h, 'purple', 1, 2); } });
  room('forgotten_party', 10, 12, 20, 24, 5, { floor: 'checker', wall: 'wall_yellow', fill: (hx, hy, h) => { const r = rng(4); P.table(5, 1.2, .75, 'white'); at(0, 0, .75, 0, () => P.cake(1)); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { at(-2 + i, s * 1.05, 0, s > 0 ? 0 : 180, () => P.chair(P.pick(r))); lathe(P.pick(r), -2 + i, s * .42, .75, [[.09, 0], [0, .28]], 8, no); } for (let i = 0; i < 18; i++) { const a = i * 20 * D; at(4.1 * Math.cos(a), 5 * Math.sin(a), 0, 0, () => { if (Math.cos(a) > -.8 && Math.abs(Math.sin(a)) > .3) P.balloon(P.pick(r), 1.7 + r() * 1.6); }); } for (let i = 0; i < 16; i++) prism(P.pick(r), [[-4.6 + i * .58, 3.9], [-4.1 + i * .58, 3.9], [-4.35 + i * .58, 3.4]], -5.7, -5.68, 'y', no); lamps(hx, hy, h, 'red', 1, 2); } });
  room('longer_corridor', -48, 24, 48, 28, 5, { floor: 'checker', wall: 'wall_pink', fill: longHall(5, 'wall_pink', 'carpet_blue') });
  room('bathroom', -20, 28, -6, 40, 5, { floor: 'checker_blue', wall: 'pool_tile', fill: (hx, hy, h) => { for (const [x, y, a] of [[-4.6, 3.2, 0], [-1.6, 3.2, 0], [1.4, 3.2, 0], [4.4, 3.2, 0]]) at(x, y, 0, a, () => at(0, 0, 0, 0, () => { P.tub(); P.duck(.001 + .55); }, 1.35)); for (let i = 0; i < 3; i++) at(-hx + .6, -4 + i * 1.8, 0, -90, () => { lathe('white', 0, 0, 0, [[.16, 0], [.1, .6], [.36, .85], [.3, .85], [0, .72]], 16); at(0, .42, 1.2, 0, () => { box('gold', -.4, 0, 0, .4, .04, 1.2); box('mirror', -.35, -.01, .05, .35, 0, 1.15); }); }); lamps(hx, hy, h, 'white', 2, 2); } });
  room('star_lobby', -6, 28, 6, 40, 5, { floor: 'marble', wall: 'wall_night', fill: (hx, hy, h) => { for (let i = 0; i < 22; i++) at(Math.cos(i * 2.4) * Math.sqrt(i) * 1.05, Math.sin(i * 2.4) * Math.sqrt(i) * 1.05, h, i * 25, () => P.hangingStar(.3 + (i % 5) * .32, .18 + (i % 3) * .06)); light(0, 0, 3, '#ffe98f', 10); for (const s of [-1, 1]) at(s * 4.8, 3, 0, 0, () => P.column(4.5)); } });
  room('room_of_doors', 6, 28, 20, 40, 5, { floor: 'checker', wall: 'wall_lilac', fill: (hx, hy, h) => { const r = rng(9); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) at(-4.9 + i * 3.2, -2.3 + j * 3, 0, (r() - .5) * 60, () => P.doorFrame(1.1, 2.3, P.pick(r), r() < .5 ? -80 * r() - 20 : 0)); at(0, 5.7, 1.6, 0, () => P.doorFrame(.6, 1.2, 'yellow')); at(5.5, 5.7, 2.6, 0, () => P.doorFrame(.9, 1.4, 'blue')); at(-4, 0, h, 0, () => tilt('x', 180, () => P.doorFrame(1, 1.4, 'pink'))); lamps(hx, hy, h, 'purple', 2, 2); } });
  room('classroom', -34, 6, -20, 24, 5, { floor: 'wood', wall: 'wall_mint', fill: (hx, hy, h) => { box('wood_dark', -hx + .18, -3.6, 1, -hx + .25, 3.6, 3); box('hedge', -hx + .25, -3.4, 1.12, -hx + .28, 3.4, 2.88, no); at(-hx + 2, 0, 0, 90, () => P.table(2.2, .9, .8, 'wood_dark')); for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) at(-2 + i * 2.2, -5.6 + j * 2.4, 0, 0, () => { at(0, 0, 0, 90, () => P.table(.9, .6, .72, 'yellow')); at(.65, 0, 0, -90, () => P.chair(['pink', 'mint', 'blue'][j % 3], .9)); }); at(-hx + .3, 5.4, 3.2, 90, () => P.clockFace(.45, true, 3, 33)); lamps(hx, hy, h, 'white', 3, 3); } });
  room('dormitory', -48, 6, -34, 24, 5, { floor: 'carpet', wall: 'wall_pink', fill: (hx, hy, h) => { for (let i = 0; i < 7; i++) for (const s of [-1, 1]) at(s * 4.6, -7.4 + i * 2.2, 0, s > 0 ? -90 : 90, () => P.bed(['pink', 'mint', 'yellow', 'purple', 'blue'][(i + (s > 0 ? 2 : 0)) % 5], 1)); lamps(hx, hy, h, 'pink', 1, 4); } });
  room('empty_office', -34, 28, -20, 34, 5, { floor: 'carpet_blue', wall: 'wall_yellow', fill: (hx, hy, h) => { for (let i = 0; i < 5; i++) at(-5.4 + i * 2.4, 1.7, 0, 0, () => { P.table(1.8, .8); at(0, .1, .75, 0, () => P.crt(.5)); at(0, -.8, 0, 180, () => P.chair('grey')); box('grey', .98, -.6, 0, 1.03, .8, 1.5); }); lamps(hx, hy, h, 'white', 4, 1); } });
  room('wardrobe', -48, 28, -34, 34, 5, { floor: 'wood_dark', wall: 'wall_red', fill: (hx, hy, h) => { const r = rng(17); tube('gold', [[-6.2, 1.9, 2.2], [4.8, 1.9, 2.2]], .03, 6); for (const x of [-6.2, -.7, 4.8]) cyl('gold', x, 1.9, 0, 2.2, .03, .03, 6); for (let i = 0; i < 24; i++) { const x = -6 + i * .45; prism(P.pick(r), [[1.75, 2.1], [2.05, 2.1], [2.3, .7], [1.5, .7]], x - .06, x + .06, 'x', no); } at(5.8, .4, 0, -90, () => P.mirrorStand(1.4, 2.8)); lamps(hx, hy, h, 'red', 2, 1); } });
  room('arcade', 20, 6, 34, 24, 5, { floor: 'arcade_rug', wall: 'wall_night', fill: (hx, hy, h) => { const m = ['pink', 'blue', 'yellow', 'purple', 'mint', 'red', 'orange']; for (let i = 0; i < 9; i++) { at(-hx + .7, -7.6 + i * 1.5, 0, 90, () => P.arcade(m[i % 7])); at(hx - .7, -7.6 + i * 1.5, 0, -90, () => P.arcade(m[(i + 3) % 7])); } for (let i = 0; i < 6; i++) for (const s of [-1, 1]) at(s * .45, -5.4 + i * 1.6, 0, s > 0 ? 90 : -90, () => P.arcade(m[(i * 2 + (s > 0 ? 1 : 0)) % 7])); for (const [x, c] of [[-3.4, 'neon_pink'], [3.4, 'neon_blue']]) box(c, x - .06, -hy + 1, h - .1, x + .06, hy - 1, h - .02, no); for (const y of [-6, 0, 6]) { light(-3.4, y, 3.8, '#ff6fc4', 8); light(3.4, y, 3.8, '#6ff0ff', 8); } } });
  room('cinema', 34, 6, 48, 24, 5, { floor: 'carpet', wall: 'wall_red', fill: (hx, hy, h) => { box('tv', -5, -hy + .2, .9, 5, -hy + .26, 3.9); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) prism('red', circleHalf(.22, s * (5.2 + i * .3)), -hy + .2, -hy + .55, 'y', no); for (let j = 0; j < 5; j++) for (let i = 0; i < 10; i++) { if (i === 4 || i === 5) continue; const x = -4.7 + i * 1.04; at(x, -3.2 + j * 1.7, 0, 180, () => { box('red', -.42, -.35, .3, .42, .3, .5); box('red', -.42, .22, .45, .42, .36, 1.15); for (const s of [-1, 1]) box('black', s * .46 - .04, -.35, 0, s * .46 + .04, .36, .68); }); } light(0, -hy + 2, 2.4, '#bfe4ff', 14); lamps(hx, hy, h, 'red', 2, 2); } });
  room('aquarium', 20, 28, 34, 34, 5, { floor: 'pool_floor', wall: 'wall_night', fill: (hx, hy, h) => { for (let i = 0; i < 4; i++) at(-4.6 + i * 3.05, 2.3, 0, 0, () => P.fishTank(2.8, 2.2)); light(-3, 1, 2, '#6fe6ff', 8); light(3, 1, 2, '#6fe6ff', 8); at(5.8, -.6, 0, -90, () => P.bench('blue')); } });
  room('clock_room', 34, 28, 48, 34, 5, { floor: 'checker', wall: 'wall_lilac', fill: (hx, hy, h) => { const r = rng(77); for (let i = 0; i < 12; i++) if (i !== 1 && i !== 5 && i !== 9) at(-6.2 + i * 1.12, hy - .2, 1 + (i % 3) * 1.1, 0, () => P.clockFace(.3 + r() * .25, true, r() * 12, r() * 60)); for (const x of [-4.4, 3.4]) at(x, 1.6, 0, 0, () => { box('wood_dark', -.4, -.25, 0, .4, .25, 2.6); prism('wood_dark', [[-.5, 2.6], [.5, 2.6], [0, 3]], -.3, .3, 'y'); at(0, -.26, 2.1, 0, () => P.clockFace(.3, true, 10, 10)); box('glass', -.28, -.28, .3, .28, -.25, 1.6, no); ball('gold', 0, -.27, .7, .14, .03, .14, 12, no); }); lamps(hx, hy, h, 'pink', 2, 1); } });
}
const circleHalf = (r, x) => [[x - r, 0], [x + r, 0], [x + r, 4.2], [x - r, 4.2]];

function second() {
  room('sky_meadow', -20, 0, -10, 24, 10, { floor: 'grass', wall: 'wall_sky', ceil: 'wall_sky', skirt: 'grass', fill: (hx, hy, h) => { const r = rng(61); at(-2, 5.5, 0, 0, () => P.lollipopTree(8, 4)); at(-.5, -6, 0, 15, () => { P.sofa('white', 2.4); }); for (let i = 0; i < 24; i++) { const x = -4.4 + r() * 5.6, y = -11 + r() * 22; if (Math.abs(y) < 2 && x > -1) continue; at(x, y, 0, r() * 360, () => P.flower(.35 + r() * .5, P.pick(r, ['petal', 'pink', 'yellow']))); } for (const [x, y, s] of [[-2, -2, 1], [2, 5, 4], [1.6, -8, 6]]) at(x, y, 3.2, 0, () => P.cloud(s, 2.4)); for (const y of [-6, 0, 6]) light(0, y, 3.8, '#fff6dd', 9); } });
  room('moon_room', 10, 0, 20, 24, 10, { floor: 'checker_blue', wall: 'wall_night', ceil: 'wall_night', fill: (hx, hy, h) => { ball('moon', .8, 5.6, 2.1, 1.9, 1.9, 1.9, 24); ringTube('gold', [.8, 5.6, .15], 1.4, .12, 'z', 0, 360, 28, 6); for (let i = 0; i < 20; i++) at(-3.6 + (i % 5) * 1.8, -10 + Math.floor(i / 5) * 5, h, i * 31, () => P.hangingStar(.4 + (i % 4) * .5, .25)); at(1.4, -5.4, 0, 180, () => P.sofa('blue', 2.6)); light(.8, 4, 2.4, '#fff0b8', 12); light(0, -6, 3.4, '#b9b4ff', 9); } });
  room('last_corridor', -20, 24, 20, 28, 10, { floor: 'carpet', wall: 'wall_lilac', fill: longHall(10, 'wall_lilac', 'carpet_blue') });
  room('impossible_stairs', -20, 28, -6, 40, 10, { floor: 'marble', wall: 'marble', fill: (hx, hy, h) => { const st = (x, y, z, a, n, mat, flip) => at(x, y, z, a, () => tilt('x', flip ? 180 : 0, () => { for (let i = 0; i < n; i++) box(mat, -.7, i * .3, i * .2, .7, i * .3 + .32, (i + 1) * .2); })); st(-5.2, -2, 0, 0, 16, 'pink'); st(-1.5, 4.6, 0, 180, 14, 'mint'); st(4.6, 3.6, h, 180, 14, 'yellow', true); st(2, 5.4, h, 0, 12, 'blue', true); at(5.6, 5.5, 1.4, 0, () => P.doorFrame(.9, 1.8, 'red')); at(-5.2, 5.7, 3.2 - .4, 0, () => P.doorFrame(.8, 1.4, 'purple')); lamps(hx, hy, h, 'white', 2, 1); } });
  room('moth_lobby', -6, 28, 6, 40, 10, { floor: 'marble', wall: 'wall_red', fill: (hx, hy, h) => { for (const s of [-1, 1]) at(s * 4.2, 1.5, 1.5, s * -50, () => P.eye(1.1, s > 0 ? 'red' : 'purple')); for (const s of [-1, 1]) lathe('gold', s * 4.2, 1.5, 0, [[.6, 0], [.3, .2], [.3, .4], [0, .5]], 14); lamps(hx, hy, h, 'red', 1, 2); } });
  room('one_chair', 6, 28, 20, 40, 10, { floor: 'wall_pink', wall: 'wall_pink', ceil: 'wall_pink', skirt: 'wall_pink', fill: (hx, hy, h) => { at(0, 1, 0, 0, () => P.chair('red', 1.3)); at(0, 1, h, 0, () => P.pendant(1.4, 'red')); at(1.2, 1.4, 0, 0, () => P.balloon('red', 1.7)); } });
}

function basement() {
  // Endless-looking pool halls: one deep blue room and two pillared wings.
  const water = (x0, y0, x1, y1, d) => { basin('pool_floor', x0, y0, x1, y1, d, 'pool_tile'); box('water', x0, y0, -.35, x1, y1, -.22); };
  const grid = (hx, hy, sx, sy, skip, h) => { for (let x = -hx + sx; x < hx - 1; x += sx) for (let y = -hy + sy; y < hy - 1; y += sy) if (!skip(x, y)) { block('pool_tile', x, y, 0, 1, 1, h); for (const s of [-1, 1]) at(x, y, h - .7, 0, () => { prism('pool_tile', [[s * .5, 0], [s * .5, .7], [s * 1.2, .7]], -.5, .5, 'y'); }); } };
  room('drowned_hall', -18, 2, 18, 40, -7, { h: 4.3, floor: 'pool_tile', wall: 'pool_tile', skirt: 'pool_floor', holes: [[-12, 8, -2, 31], [2, 8, 12, 31]], fill: (hx, hy, h) => { for (const s of [-1, 1]) water(s < 0 ? -12 : 2, -13, s < 0 ? -2 : 12, 10, 1.4); for (const x of [-15, 0, 15]) for (const y of [-15.8, -9, -2.3, 4.4, 12.6]) if (!(x === 0 && y > 12)) block('pool_tile', x, y, 0, 1.1, 1.1, h); for (const s of [-1, 1]) { at(s * 7, -2, -.4, s * 50, () => P.duck(2.2)); for (const y of [-14, 0, 14]) { light(s * 7, y, 3.4, '#d6fbff', 13); ball('lamp', s * 7, y, h - .05, .5, .5, .12, 14); } } at(7, 5, -.5, 0, () => P.doorFrame(1.1, 2.3, 'red')); } });
  room('pillar_pools', -46, 8, -18, 32, -7, { h: 4.3, floor: 'pool_tile', wall: 'pool_tile', skirt: 'pool_floor', holes: [[-43, 11, -33, 19], [-43, 22, -33, 29], [-30, 13, -23, 27]], fill: (hx, hy, h) => { water(-11, -9, -1, -1, 1.4); water(-11, 2, -1, 9, 1.4); water(2, -7, 9, 7, 1.4); for (const [x, y] of [[-12.4, .5], [.5, -4], [.5, 5], [.5, .5], [-6, .5], [11.6, -8], [11.6, 9], [5.5, -9.6], [5.5, 9.8]]) block('pool_tile', x, y, 0, .9, .9, h); at(-6, -5, 1.3, 30, () => P.eye(1.4, 'mint')); for (const [x, y] of [[-6, -5], [-6, 5.5], [5.5, 0], [11.6, 0]]) { light(x, y, 3.5, '#d6fbff', 12); ball('lamp', x, y, h - .05, .5, .5, .12, 14); } } });
  room('slide_pools', 18, 8, 46, 32, -7, { h: 4.3, floor: 'pool_tile', wall: 'wall_yellow', skirt: 'pool_floor', holes: [[24, 12, 40, 28]], fill: (hx, hy, h) => { water(-8, -8, 8, 8, 1.4); for (const x of [-10.5, 11]) for (const y of [-10, 0, 10]) if (!(x < 0 && y === 0)) block('pool_tile', x, y, 0, .9, .9, h); at(4, 11.2, 0, 0, () => P.slide(2, 'pink')); at(0, 0, -.4, 20, () => P.duck(3)); for (const x of [-6, 6]) for (const y of [-7, 7]) { light(x, y, 3.5, '#fff3b8', 12); ball('lamp', x, y, h - .05, .5, .5, .12, 14); } } });
}

const roofZ = x => 15 + (20 - Math.abs(x)) * .78;
function attic() {
  zone('house_attic', () => {
    plate('wood', -20, 0, 20, 40, 14.7, 15); marker('room', 'ROOM_attic', [0, 20, 15], { size: [40, 40, 15] }); rooms.push({ name: 'attic', box: [-20, 0, 15, 20, 40, 30] });
    const us = [...new Set([...range(41, i => -20 + i), ...range(17, i => 3.2 * Math.cos(Math.PI * i / 16)), -1, 1].map(v => +v.toFixed(4)))].sort((a, b) => a - b);
    const eyeHole = u => Math.abs(u) < 3.2 ? Math.sqrt(3.2 ** 2 - u * u) : 0, zc = 21.5;
    for (const [y0, y1, mat] of [[-.3, 0, 'facade'], [0, .15, 'wood']]) { slices(mat, us, () => 15, u => Math.abs(u) <= 3.2 ? zc - eyeHole(u) : roofZ(u) - .2, y0, y1); slices(mat, us.filter(u => Math.abs(u) <= 3.2), u => zc + eyeHole(u), u => roofZ(u) - .2, y0, y1); }
    for (const [y0, y1, mat] of [[40, 40.3, 'facade'], [39.85, 40, 'wood']]) { slices(mat, us.filter(u => u <= -1), () => 15, u => roofZ(u) - .2, y0, y1); slices(mat, us.filter(u => u >= 1), () => 15, u => roofZ(u) - .2, y0, y1); slices(mat, [-1, 0, 1], () => 18.1, u => roofZ(u) - .2, y0, y1); }
    ringTube('trim', [0, -.32, zc], 3.35, .3, 'y', 0, 360, 36, 8, no); ringTube('gold', [0, -.5, zc], 3.75, .12, 'y', 0, 360, 36, 6, no); at(0, .5, zc, 0, () => P.eye(3.05, 'blue'));
    for (let y = 2; y < 40; y += 4) { for (const s of [-1, 1]) bar('wood_dark', [s * 19.8, y, 15], [0, y, 30.1], .3, no); bar('wood_dark', [-9, y, 23.4], [9, y, 23.4], .25, no); }
    const r = rng(90); at(-9, 12, 15, 40, () => P.teddy(5, 'pink')); at(9.5, 9, 15, -60, () => P.rockingHorse('cream')); at(11, 20, 15, -90, () => at(0, 0, 0, 0, () => P.rockingHorse('white'), 2.4)); at(-11, 26, 15, 60, () => P.piano()); at(8, 32, 15, 20, () => P.mirrorStand(1.6, 3.4)); at(-6.5, 33, 15, 0, () => P.sofa('purple', 2.6));
    for (let i = 0; i < 30; i++) { const s = r() < .5 ? -1 : 1, x = s * (13 + r() * 4.4), y = 3 + r() * 34, w = .6 + r() * .9; at(x, y, 15, r() * 90, () => { block(P.pick(r, ['wood', 'wood_dark', 'cream']), 0, 0, 0, w, w * .8, w * .8); if (r() < .4) at(0, 0, w * .8, 20, () => P.crt(.5, P.pick(r))); }); }
    for (let i = 0; i < 24; i++) at(-7 + r() * 14, 3 + r() * 32, 27, r() * 90, () => P.hangingStar(1 + r() * 4, .3 + r() * .3)); for (const y of [6, 14, 22, 30, 37]) at(0, y, 26, 0, () => P.pendant(3, 'yellow'));
  });
}

function shell() {
  zone('house_exterior', () => {
    const Z = -.8;
    facade('facade', 'x', 0, -20, 20, Z, 15, -1); facade('facade', 'x', 40, -20, 20, Z, 15, 1);
    for (const s of [-1, 1]) {
      facade('facade', 'y', s * 20, -.3, 5.7, Z, 15, s); facade('facade', 'y', s * 20, 34.3, 40.3, Z, 15, s); facade('facade', 'y', s * 20, 5.7, 34.3, 10, 15, s);
      const [a, b] = s < 0 ? [-48, -20] : [20, 48]; facade('facade_blue', 'x', 6, a, b, Z, 10.3, -1); facade('facade_blue', 'x', 34, a, b, Z, 10.3, 1); facade('facade_blue', 'y', s * 48, 5.7, 34.3, Z, 10, s);
      for (const y of [-.15, 40.15]) lathe('trim', s * 20.15, y, Z, [[.6, 0], [.6, .8], [.42, 1], [.42, 15.2], [.6, 15.5], [.6, 15.8]], 12); for (const y of [5.85, 34.15]) lathe('trim', s * 48.15, y, Z, [[.55, 0], [.55, .8], [.38, 1], [.38, 10.6], [.55, 10.9], [.55, 11.9], [0, 12.1]], 12);
      box('trim', s < 0 ? -48.8 : 48, 23.9, -.3, s < 0 ? -48 : 48.8, 28.1, 0); box('trim', s < 0 ? -48.8 : 48, 23.9, 4.7, s < 0 ? -48 : 48.8, 28.1, 5); box('trim', s < 0 ? -48.9 : 47.9, 23.9, 9.7, s < 0 ? -47.9 : 48.9, 28.1, 10); // sills into the side towers
    }
    for (const z of [-7, 0, 5, 10, 15]) box('trim', -1.1, 39.9, z - .3, 1.1, 41.4, z); // sills into the clock tower
    for (const s of [-1, 1]) for (const z of [0, 5, 10]) box('trim', Math.min(s * 19.9, s * 20.4), 24.9, z - .3, Math.max(s * 19.9, s * 20.4), 27.1, z);
    // porch and balcony
    box('marble', -7, -5, -.8, 7, -.3, 0); for (let i = 1; i < 4; i++) box('marble', -7 - i * .4, -5 - i * .4, -.8, 7 + i * .4, -.3, -i * .2);
    for (const x of [-6.2, -2.6, 2.6, 6.2]) at(x, -4.3, 0, 0, () => P.column(4.6, .34)); box('trim', -7, -5, 4.6, 7, -.3, 5); box('checker', -6.8, -4.8, 5, 6.8, -.3, 5.03); at(-6.8, -4.8, 5.03, 0, () => P.balustrade(13.6)); for (const x of [-6.8, 6.8]) at(x, -4.8, 5.03, 90, () => P.balustrade(4.4));
    prism('trim', [[-3.4, 4.6], [3.4, 4.6], [0, 6.4]], -5.25, -5.02, 'y', no); at(0, -5.3, 5.2, 0, () => P.eye(.5, 'purple')); at(0, -2.6, 4.6, 0, () => P.pendant(.5, 'pink'));
    for (const s of [-1, 1]) { at(s * 4.4, -2, 0, s * -20, () => P.sofa('mint', 1.8)); at(s * 5, -3, 5.03, 0, () => P.roundTable(.5)); }
  });
  zone('house_roof', () => {
    for (const s of [-1, 1]) prism('roof', [[s * 21.4, roofZ(21.4)], [s * 21.4, roofZ(21.4) + .55], [0, 31.15], [0, 30.6]], -1.4, 41.2, 'y');
    box('trim', -.35, -1.6, 30.9, .35, 41.4, 31.35); for (let y = 0; y < 41; y += 2) at(0, y, 31.35, 90, () => prism('gold', [[-.25, 0], [.25, 0], [0, .9]], -.04, .04, 'y', no));
    for (const s of [-1, 1]) for (const y of [-1.45, 41.05]) prism('trim', [[s * 21.7, roofZ(21.7) - .1], [s * 21.7, roofZ(21.7) + .75], [0, 31.45], [0, 30.3]], y, y + .25, 'y', no);
    for (const s of [-1, 1]) for (const y of [9, 20, 31]) at(s * 15.5, y, 17.6, s > 0 ? 90 : -90, () => { // dormers
      box('facade', -1.7, -2.4, -.6, 1.7, 2.6, 3); prism('facade', [[-1.7, 3], [1.7, 3], [0, 4.7]], -2.4, 4.6, 'y'); for (const q of [-1, 1]) prism('roof_teal', [[q * 2.15, 2.5], [q * 2.15, 2.8], [0, 5.1], [0, 4.75]], -2.8, 5, 'y'); at(-1, -2.45, .6, 0, () => { box('glass', 0, -.02, 0, 2, .04, 2.1, no); for (const x of [0, .97, 1.94]) box('trim', x, -.08, 0, x + .07, .03, 2.1, no); for (const z of [-.05, 1, 2.1]) box('trim', -.05, -.1, z, 2.06, .03, z + .08, no); }); });
    // chimneys that lost their way
    for (const [x, y, k] of [[-13, 5, 1], [13, 35, -1]]) { tube('brick', [[x, y, 18], [x, y, 27], [x + k * .4, y, 29], [x + k * 1.6, y, 30.4], [x + k * 1.6, y, 31.6], [x, y, 33], [x - k * 1.2, y, 34.6], [x - k * 1.2, y, 36.5]], 1, 8); cyl('trim', x - k * 1.2, y, 36.3, 36.8, 1.25, 1.25, 8); at(x - k * 1.2, y, 38, 0, () => P.cloud(3, 5)); }
    // roof terraces on both wings
    for (const s of [-1, 1]) { const x0 = s < 0 ? -48 : 20; plate(s < 0 ? 'pool_tile' : 'grass', x0, 6, x0 + 28, 34, 9.7, 10); for (const y of [5.85, 34.15]) at(x0, y, 10.3, 0, () => P.balustrade(28)); at(s * 48.15, 6, 10, 90, () => P.balustrade(17.8)); at(s * 48.15, 28.2, 10, 90, () => P.balustrade(6)); }
    marker('poi', 'POI_terrace_pool', [-31, 26, 10]); marker('poi', 'POI_terrace_garden', [30, 22, 10]);
    at(-34, 16, 10, 0, () => { box('trim', -8.4, -6.4, 0, 8.4, -6, .8); box('trim', -8.4, 6, 0, 8.4, 6.4, .8); for (const x of [-8.4, 8]) box('trim', x, -6, 0, x + .4, 6, .8); box('water', -8, -6, .02, 8, 6, .62); at(-3, 0, .3, 40, () => P.duck(3.2)); at(4, 2.4, .4, -30, () => P.duck(1.4)); ringTube('pink', [3.6, -3, .7], .8, .28, 'z', 0, 360, 22, 8, no); }); for (let i = 0; i < 4; i++) at(-42 + i * 4.4, 31.4, 10, 0, () => { tilt('x', -8, () => box(['pink', 'yellow', 'mint', 'purple'][i], -.4, -1, .3, .4, 1, .38)); cyl('white', 1.1, .3, 0, 2.6, .04, .04, 6); lathe(['red', 'blue', 'orange', 'green'][i], 1.1, .3, 2.2, [[1.5, 0], [0, .7]], 10, no); });
    at(34, 14, 10, 0, () => P.swingSet()); at(42, 11, 10, 0, () => P.lollipopTree(5, 6)); at(26, 12, 10, 0, () => P.lollipopTree(6, 5)); at(42, 30.5, 10, 30, () => P.seesaw()); at(30, 30, 10, 0, () => P.bench()); const r = rng(303); for (let i = 0; i < 30; i++) { const x = 21 + r() * 26, y = 7 + r() * 26; if (Math.abs(y - 26) > 2.4) at(x, y, 10, r() * 360, () => P.flower(.4 + r() * .6, P.pick(r, ['petal', 'pink', 'yellow', 'purple']))); }
  });
}

export const TOWERS = { west: [-48.9 - APO, 26], east: [48.9 + APO, 26], clock: [0, 40.9 + APO] };
function towers() {
  zone('tower_west', () => at(...TOWERS.west, 0, 0, () => { // the watching tower
    tower(0, 25, 0, [0, 5, 10], 'wall_lilac', 'facade', 1); spiral([0, 5, 10, 15, 20, 25], 0, 1, APO - .62, 'pink'); lookout(25, 0, 'checker'); marker('poi', 'POI_watching_tower', [4, 1.5, 25]);
    crown(25, 6.4); lathe('roof_teal', 0, 0, 31.4, [[APO + 1.3, 0], [APO + 1.3, .4], [APO - .6, 1.6], [4.6, 2.6], [0, 2.8]], 8, { crease: 20 }); lathe('gold', 0, 0, 34, [[4.2, 0], [4.6, .5], [4, 1.2], [0, 1.4]], 24); at(0, 0, 40.2, -12, () => P.eye(5.6, 'purple')); }));
  zone('tower_east', () => at(...TOWERS.east, 0, 0, () => { // the observatory
    tower(0, 25, 180, [0, 5, 10], 'wall_night', 'facade', 2); spiral([0, 5, 10, 15, 20, 25], 180, 1, APO - .62, 'blue'); lookout(25, 180, 'checker_blue'); marker('poi', 'POI_observatory', [-4, -1.5, 25]);
    crown(25, 5.4); lathe('trim', 0, 0, 30.4, [[APO + 1, 0], [APO + 1, .6], [0, .7]], 8); lathe('roof', 0, 0, 31, [[APO - .2, 0], ...range(9, i => [(APO - .2) * Math.cos((i + 1) * 10 * D), (APO - .2) * Math.sin((i + 1) * 10 * D)]).slice(0, 8), [0, APO - .2]], 28, { crease: 50 }); ringTube('gold', [0, 0, 31.1], APO, .22, 'z', 0, 360, 32, 6, no); at(-3.6, -2.6, 25, 200, () => P.telescope(1.2)); at(0, 0, 38.2, 0, () => { cyl('gold', 0, 0, 0, 1.6, .12, .08, 8); ball('moon', 0, 0, 2.6, 1.2, 1.2, 1.2, 16); ringTube('gold', [0, 0, 2.6], 2.1, .09, 'z', 0, 360, 28, 6, no); }); }));
  zone('tower_clock', () => at(...TOWERS.clock, 0, 0, () => {
    tower(-7, 34, -90, [-7, 0, 5, 10, 15], 'wall_sky', 'facade', 3); spiral([-7, 0, 5, 10, 15, 20, 25, 30], -90, 1, APO - .62, 'mint', 33); lookout(30, -90, 'checker'); marker('poi', 'POI_bell_loft', [1.5, -4, 30]);
    crown(34, 8, 'marble'); spire(APO + .4, 42.6, 24, 'roof'); for (let i = 0; i < 4; i++) at(0, 0, 0, i * 90, () => at(0, -APO - .55, 38.4, 0, () => { P.clockFace(3.3, false); })); lathe('gold', 0, 0, 35, [[2.2, 0], [2.1, .3], [1.5, 1.2], [1.2, 2.4], [.5, 3.1], [0, 3.2]], 24); ball('gold', 0, 0, 34.9, .4, .4, .5, 12); cyl('gold', 0, 0, 38, 42.4, .1, .1, 8); }));
  const [x, y] = TOWERS.clock; for (let i = 0; i < 4; i++) { const a = -90 + i * 90, p = [x + (APO + .55) * Math.cos(a * D), y + (APO + .55) * Math.sin(a * D), 38.4]; for (const [n, ang, w, l, d] of [['hour', 305, .26, 1.6, .75], ['minute', 60, .17, 2.6, .85]]) zone(`clock_${n}_hand_${i + 1}`, () => at(p[0], p[1], p[2], a + 90, () => tilt('y', ang, () => box('black', -w, -d, -.4, w, -d + .08, l, no))), p); }
}
/** Open arcade under a tower's roof: eight pillars, a parapet and arches. */
function crown(z, h, mat = 'trim') { const R = (APO - .1) / Math.cos(22.5 * D); for (let i = 0; i < 8; i++) { const a = (i * 45 - 22.5) * D, side = 2 * R * Math.sin(22.5 * D); at(R * Math.cos(a), R * Math.sin(a), 0, i * 45 + 90, () => { wall(mat, 0, side, z, z + h, .35, [{ u: side / 2, w: side - 1.3, z0: z + 1.05, z1: z + h - .7, arch: true }]); }); } }
