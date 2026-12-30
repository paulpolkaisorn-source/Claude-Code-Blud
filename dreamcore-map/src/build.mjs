// node src/build.mjs            writes export/
// node src/build.mjs --stl DIR  also writes one STL (mm) for each material
import fs from 'node:fs'; import path from 'node:path';
import { solids, zones, markers } from './lib.mjs';
import { buildHouse, rooms } from './house.mjs';
import { buildGrounds } from './grounds.mjs';
import { glb, stl } from './export.mjs';
import { check } from './check.mjs';
buildHouse(); buildGrounds();
const out = path.resolve(import.meta.dirname, '../export'); fs.mkdirSync(out, { recursive: true });
let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const s of solids) for (const v of s.world) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], v[i]); hi[i] = Math.max(hi[i], v[i]); }
const visual = glb(path.join(out, 'dreamcore_map.glb'), solids, zones, markers), col = glb(path.join(out, 'dreamcore_collision.glb'), solids, zones, markers, { collision: true });
const yUp = p => [p[0], p[2], -p[1]].map(v => +v.toFixed(2)), of = k => markers.filter(m => m.kind === k).map(({ kind, p, ...m }) => ({ ...m, position: yUp(p) }));
fs.writeFileSync(path.join(out, 'map_data.json'), JSON.stringify({ units: 'metres', up: 'Y', forward: '-Z is north', spawn: of('spawn'), rooms: of('room').map(({ size, ...m }) => ({ ...m, size: [size[0], size[2], size[1]] })), points: of('poi'), lights: of('light') }, null, 1));
console.log({ solids: solids.length, zones: zones.size, rooms: rooms.length, sizeM: hi.map((v, i) => +(v - lo[i]).toFixed(1)), visual, col, lights: of('light').length });
const i = process.argv.indexOf('--stl'); if (i > 0) { const dir = process.argv[i + 1]; fs.mkdirSync(dir, { recursive: true }); const by = new Map(); for (const s of solids) { if (s.hide.every(Boolean) || (s.mat !== 'grass' && s.mat !== 'rock' && s.hide.some(Boolean) && false)) continue; const k = s.mat; if (!by.has(k)) by.set(k, []); by.get(k).push(s); } let n = 0; for (const [k, l] of by) n += stl(path.join(dir, k + '.stl'), l); console.log('STL files', by.size, 'triangles', n); }
if (!process.argv.includes('--no-check')) check(solids, markers);
