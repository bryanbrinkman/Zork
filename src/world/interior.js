// Inside the white house: living room (west) and kitchen (east) as one continuous space.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mats, plain, box, cyl, grp, plane, wall, M, sph } from '../engine/mats.js';
import { rugTex, canvasTex, shaftTex, runeTex } from '../engine/textures.js';
import { rng } from '../engine/noise.js';
import { windowUnit, HOUSE } from './house.js';
import { SUN, aimSun, duskOf } from './outdoor.js';
import * as props from './props.js';
import { dressInterior } from './dressing.js';

let _env = null;
export function interiorEnv(renderer) { if (!_env) { const pm = new THREE.PMREMGenerator(renderer); _env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); } return _env; }

const outsideTex = () => canvasTex(256, 256, (x, W, H) => {
  const R = rng(5); const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f4f1dc'); g.addColorStop(0.45, '#c9d2a8'); g.addColorStop(1, '#55683a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.filter = 'blur(9px)';
  for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(${R.range(40, 110) | 0},${R.range(80, 140) | 0},${R.range(30, 70) | 0},0.5)`; x.beginPath(); x.ellipse(R() * W, R.range(40, H), R.range(15, 50), R.range(20, 70), 0, 0, 6.3); x.fill(); }
  for (let i = 0; i < 7; i++) { x.fillStyle = 'rgba(50,40,30,0.6)'; x.fillRect(R() * W, 0, R.range(6, 16), H); }
});

export const ROOM = { x0: -5.7, x1: 5.7, z0: -3.7, z1: 3.7, h: 2.75, part: 1.2 };
export const SPOTS = { rug: [-2.3, 0.5], case: [-2.4, -3.38], table: [3.6, 0.4], side: [-4.75, -3.2], hearth: [4.6, -3.2] };

export function buildInterior(gfx) {
  const scene = new THREE.Scene(), R = rng(404), { x0, x1, z0, z1, h, part } = ROOM, solids = [];
  scene.background = new THREE.Color(0x0a0907); scene.fog = new THREE.FogExp2(0x1a1610, 0.018);
  scene.environment = interiorEnv(gfx.renderer); scene.environmentIntensity = 0.16;
  const hemiI = new THREE.HemisphereLight(0xb9c0c4, 0x6a5238, 0.5); scene.add(hemiI); const views = []; const up = new THREE.PointLight(0xffd6a0, 1.6, 9, 1.4); up.position.set(-2.4, 0.3, 0.6); scene.add(up);
  const sun = new THREE.DirectionalLight(0xffd9a4, 9); sun.position.copy(SUN).multiplyScalar(30); sun.castShadow = true; sun.shadow.mapSize.set(gfx.q.shadow, gfx.q.shadow);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8, near: 5, far: 60 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2; scene.add(sun, sun.target);
  const solid = (x, z, w, d) => solids.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]);
  // lathe-turned furniture leg: square blocks top and bottom, vase and ring turnings between
  const legGeo = new Map();
  const leg = (parent, x, z, h, mat, r = 0.035) => { const key = h.toFixed(2) + r; if (!legGeo.has(key)) { const P = [[0.55, 0], [0.75, 0.02], [0.8, 0.06], [0.5, 0.1], [0.62, 0.13], [0.95, 0.2], [0.8, 0.3], [0.52, 0.52], [0.48, 0.6], [0.78, 0.64], [0.5, 0.67], [0.9, 0.72], [0.62, 0.78], [1, 0.8]].map(([k, t]) => new THREE.Vector2(k * r, t * h)); legGeo.set(key, new THREE.LatheGeometry(P, 12)); }
    const m = new THREE.Mesh(legGeo.get(key), mat); m.position.set(x, 0, z); m.castShadow = m.receiveShadow = true; parent.add(m); box(parent, x, h * 0.9, z, r * 2.05, h * 0.2, r * 2.05, mat, { rot: true }); return m; };

  // ---- shell ----
  const [rx, rz] = SPOTS.rug, TD = 1.1;
  const fl = mats.floor; // floor with trapdoor hole
  box(scene, (x0 + rx - TD / 2) / 2, -0.06, 0, rx - TD / 2 - x0, 0.12, 7.6, fl); box(scene, (x1 + rx + TD / 2) / 2, -0.06, 0, x1 - rx - TD / 2, 0.12, 7.6, fl);
  box(scene, rx, -0.06, (z0 + rz - TD / 2) / 2 - 0.05, TD, 0.12, rz - TD / 2 - z0 + 0.1, fl); box(scene, rx, -0.06, (z1 + rz + TD / 2) / 2 + 0.05, TD, 0.12, z1 - rz - TD / 2 + 0.1, fl);
  box(scene, 0, h + 0.3, 0, 12, 0.5, 8, mats.boards);
  box(scene, 0, h + 0.005, 0, 11.4, 0.02, 7.4, M('floorPlanks', { color: 0x9a8a78 }), { cast: false });
  for (let x = x0 + 0.7; x < x1; x += 1.25) box(scene, x, h - 0.09, 0, 0.14, 0.18, 7.4, mats.beam, { tile: 0.8, rot: true, cast: false });
  const wy = { y0: 0.85, y1: 2.25 }, T = 0.2, wp = mats.wallpaper, pl = mats.plaster;
  const wins = []; // {x,z,ry,boarded}
  const W = (x, z, ry, boarded, seed) => { const u = windowUnit(scene, { boarded, seed, backing: false }); u.position.set(x, 1.55, z); u.rotation.y = ry; wins.push({ x, z, ry, boarded, u }); return u; };
  // living room walls (wallpaper), kitchen walls (plaster)
  wall(scene, 'z', x0 - T / 2, z0 - T, z1 + T, 0, h, T, wp, [{ a: -2.95, b: -1.85, ...wy }, { a: 1.85, b: 2.95, ...wy }]);
  wall(scene, 'x', z1 + T / 2, x0, part, 0, h, T, wp, [{ a: -4.05, b: -2.95, ...wy }, { a: -1.05, b: 0.05, ...wy }]);
  wall(scene, 'x', z0 - T / 2, x0, part, 0, h, T, wp, [{ a: -3.05, b: -1.95, ...wy }]);
  wall(scene, 'x', z1 + T / 2, part, x1, 0, h, T, pl);
  wall(scene, 'x', z0 - T / 2, part, x1, 0, h, T, pl, [{ a: 2.05, b: 3.15, ...wy }]);
  wall(scene, 'z', x1 + T / 2, z0 - T, z1 + T, 0, h, T, pl, [{ a: HOUSE.win.z - 0.55, b: HOUSE.win.z + 0.55, ...wy }]);
  W(x0 - T - 0.01, -2.4, -Math.PI / 2, true, 1); W(x0 - T - 0.01, 2.4, -Math.PI / 2, true, 2);
  W(-3.5, z1 + T + 0.01, 0, true, 3); W(-0.5, z1 + T + 0.01, 0, true, 4); W(-2.5, z0 - T - 0.01, Math.PI, true, 5); W(2.6, z0 - T - 0.01, Math.PI, true, 6);
  const kwin = W(x1 + T + 0.01, HOUSE.win.z, Math.PI / 2, false, 7);
  // partition with doorway
  wall(scene, 'z', part, z0, z1, 0, h, 0.16, pl, [{ a: -0.55, b: 0.55, y0: 0, y1: 2.1 }]);
  plane(scene, part - 0.082, h / 2, (z0 - 0.55) / 2, z0 * -1 - 0.55, h, wp, { ry: -Math.PI / 2, recv: true }); plane(scene, part - 0.082, h / 2, (z1 + 0.55) / 2, z1 - 0.55, h, wp, { ry: -Math.PI / 2, recv: true });
  plane(scene, part - 0.082, (h + 2.1) / 2, 0, 1.1, h - 2.1, wp, { ry: -Math.PI / 2, recv: true });
  for (const s of [-1, 1]) for (const dx of [-0.09, 0.09]) box(scene, part + dx, 1.07, s * 0.6, 0.03, 2.14, 0.12, mats.wood, { rot: true, tile: 0.8 });
  for (const dx of [-0.09, 0.09]) box(scene, part + dx, 2.16, 0, 0.03, 0.12, 1.32, mats.wood, { tile: 0.8 });
  solid(part, (z0 - 0.55) / 2, 0.3, -z0 - 0.55); solid(part, (z1 + 0.55) / 2, 0.3, z1 - 0.55);
  // wainscot, rails, baseboards, window casings
  const wn = M('darkWood', { color: 0xa89880 }), kwn = M('plaster', { color: 0x7f8c7c, macro: 0.35 });
  const skirtX = (xa, xb, z, m, s) => { box(scene, (xa + xb) / 2, 0.42, z, xb - xa, 0.84, 0.025, m, { rot: true, tile: 0.9, cast: false }); box(scene, (xa + xb) / 2, 0.86, z - s * 0.01, xb - xa, 0.05, 0.05, mats.wood, { cast: false, tile: 0.8 }); box(scene, (xa + xb) / 2, 0.07, z - s * 0.012, xb - xa, 0.14, 0.03, mats.wood, { cast: false, tile: 0.8 }); };
  const skirtZ = (za, zb, x, m, s) => { box(scene, x, 0.42, (za + zb) / 2, 0.025, 0.84, zb - za, m, { rot: true, tile: 0.9, cast: false }); box(scene, x - s * 0.01, 0.86, (za + zb) / 2, 0.05, 0.05, zb - za, mats.wood, { cast: false, tile: 0.8 }); box(scene, x - s * 0.012, 0.07, (za + zb) / 2, 0.03, 0.14, zb - za, mats.wood, { cast: false, tile: 0.8 }); };
  skirtX(x0, part - 0.08, z1 - 0.012, wn, 1); skirtX(x0, part - 0.08, z0 + 0.012, wn, -1); skirtZ(z0, -0.72, x0 + 0.012, wn, -1); skirtZ(0.72, z1, x0 + 0.012, wn, -1);
  skirtZ(z0, -0.6, part - 0.092, wn, 1); skirtZ(0.6, z1, part - 0.092, wn, 1);
  skirtX(part + 0.08, x1, z1 - 0.012, kwn, 1); skirtX(part + 0.08, 4.0, z0 + 0.012, kwn, -1); skirtZ(z0, z1, x1 - 0.012, kwn, 1); skirtZ(z0, -0.6, part + 0.092, kwn, -1); skirtZ(0.6, z1, part + 0.092, kwn, -1);
  for (const w of wins) { const c = grp(scene, w.x, 1.55, w.z); c.rotation.y = w.ry; const zi = -T - 0.03;
    for (const s of [-1, 1]) box(c, s * 0.62, 0, zi, 0.1, 1.6, 0.03, mats.wood, { rot: true, cast: false, tile: 0.8 });
    box(c, 0, 0.76, zi, 1.34, 0.1, 0.03, mats.wood, { cast: false, tile: 0.8 }); box(c, 0, -0.74, zi - 0.04, 1.4, 0.05, 0.14, mats.wood, { cast: false, tile: 0.8 });
    const v = plane(c, 0, 0.3, 1.4, 5, 4, new THREE.MeshBasicMaterial({ map: outsideTex(), color: new THREE.Color(2.6, 2.5, 2.2), fog: false })); v.userData.noAO = true; views.push(v.material);
  }
  // light sheets through the sun-facing windows (gaps between boards)
  const shaftM = new THREE.MeshBasicMaterial({ map: shaftTex(), color: new THREE.Color(1.0, 0.82, 0.56), transparent: true, opacity: 0.11, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const shafts = [];
  const sheet = (ax, wxz, y, half) => {      // ax: wall axis ('x' => wall runs along x), wxz: [x,z] on the wall
    const L = (y) / SUN.y * 1.02, dir = new THREE.Vector3(-SUN.x, -SUN.y, -SUN.z), a = new THREE.Vector3(wxz[0], y, wxz[1]);
    const side = ax === 'x' ? new THREE.Vector3(half, 0, 0) : new THREE.Vector3(0, 0, half);
    const p = [a.clone().sub(side), a.clone().add(side), a.clone().add(side).addScaledVector(dir, L), a.clone().sub(side).addScaledVector(dir, L)];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap((v) => [v.x, v.y, v.z]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new THREE.Mesh(g, shaftM); m.userData.noAO = true; m.renderOrder = 5; scene.add(m); shafts.push(m);
  };
  for (const wx of [-3.5, -0.5]) for (const y of [1.2, 1.63, 2.06]) sheet('x', [wx, z1], y, 0.5);
  for (const wz of [-2.4, 2.4]) for (const y of [1.2, 1.63, 2.06]) sheet('z', [x0, wz], y, 0.5);
  // soft sky fill near the open kitchen window, warm bounce in the living room
  const kf = new THREE.SpotLight(0xcfe0ea, 28, 9, 1.0, 0.9, 1.6); kf.position.set(x1 + 0.6, 1.9, HOUSE.win.z); kf.target.position.set(2.5, 0.6, 0.2); kf.castShadow = true; kf.shadow.mapSize.set(1024, 1024); kf.shadow.bias = -0.002; scene.add(kf, kf.target);
  const lf = new THREE.PointLight(0xffc98a, 2.2, 7, 1.8); lf.position.set(-2.4, 0.5, 1.4); scene.add(lf);
  const nf = new THREE.PointLight(0xbfd0dc, 1.4, 6, 1.8); nf.position.set(2.6, 1.6, -3.0); scene.add(nf);

  // ---- living room ----
  // nailed-shut door with carved lettering (west wall)
  const gd = grp(scene, x0 + 0.02, 0, 0); gd.rotation.y = Math.PI / 2;
  box(gd, 0, 1.05, 0.03, 1.1, 2.1, 0.07, M('weathered', { color: 0x9a8468 }), { rot: true, tile: 0.7 });
  for (const s of [-1, 1]) box(gd, s * 0.62, 1.08, 0.04, 0.14, 2.2, 0.1, mats.wood, { rot: true, tile: 0.8 }); box(gd, 0, 2.2, 0.04, 1.4, 0.16, 0.1, mats.wood, { tile: 0.8 });
  for (const y of [0.35, 1.75]) { box(gd, 0, y, 0.075, 1.0, 0.07, 0.012, mats.iron); for (let i = -2; i <= 2; i++) cyl(gd, i * 0.2, y, 0.085, 0.012, 0.012, 0.01, mats.iron, 6).rotation.x = Math.PI / 2; }
  plane(gd, 0, 1.38, 0.068, 0.92, 0.23, new THREE.MeshStandardMaterial({ map: runeTex(), transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
  for (let i = 0; i < 3; i++) { const b = box(gd, R.range(-0.05, 0.05), 0.75 + i * 0.5, 0.1, 1.5, 0.16, 0.028, mats.boards, { tile: 0.5, rot: true }); b.rotation.z = R.range(-0.14, 0.14); }
  // trophy case (north wall)
  const [cx, cz] = SPOTS.case, tc = grp(scene, cx, 0, cz), wd = mats.wood;
  box(tc, 0, 0.3, 0, 1.7, 0.6, 0.5, wd, { rot: true }); box(tc, 0, 1.95, 0, 1.76, 0.1, 0.54, wd); box(tc, 0, 2.03, 0, 1.6, 0.06, 0.46, wd);
  box(tc, 0, 1.25, -0.22, 1.66, 1.3, 0.03, plain(0x1c0d0f, 1), { cast: false });
  for (const s of [-1, 1]) { box(tc, s * 0.82, 1.25, 0, 0.06, 1.32, 0.5, wd, { rot: true }); }
  box(tc, 0, 1.25, 0.22, 0.05, 1.3, 0.05, wd, { rot: true }); box(tc, 0, 1.24, 0, 1.6, 0.025, 0.42, wd, { cast: false });
  const cg = new THREE.MeshBasicMaterial({ color: 0xa9bcb4, transparent: true, opacity: 0.045, depthWrite: false });
  for (const s of [-1, 1]) { const d = plane(tc, s * 0.4, 1.25, 0.235, 0.74, 1.28, cg); d.renderOrder = 3; cyl(tc, s * 0.06, 1.2, 0.26, 0.012, 0.012, 0.03, mats.brass, 8).rotation.x = Math.PI / 2; }
  solid(cx, cz, 1.8, 0.6);
  for (const [y, w, d, h] of [[2.075, 1.84, 0.58, 0.03], [2.11, 1.92, 0.62, 0.035], [0.62, 1.78, 0.56, 0.04], [0.02, 1.76, 0.54, 0.04]]) box(tc, 0, y, 0, w, h, d, wd);   // cornice and plinth mouldings
  for (const a of [-1, 1]) for (const b of [-1, 1]) sph(tc, a * 0.78, -0.0, b * 0.2, 0.06, wd, 1, 0.7, 1, 12);
  for (const a of [-1, 1]) { for (const e of [-1, 1]) { box(tc, a * 0.4 + e * 0.345, 1.25, 0.24, 0.05, 1.28, 0.03, wd, { rot: true, cast: false }); box(tc, a * 0.4, 1.25 + e * 0.615, 0.24, 0.74, 0.05, 0.03, wd, { cast: false }); } box(tc, a * 0.4, 0.3, 0.255, 0.66, 0.44, 0.012, M('darkWood', { color: 0xc9b9a4 }), { rot: true, cast: false }); }
  box(tc, 0, 1.12, 0.262, 0.03, 0.07, 0.006, mats.brass, { cast: false });
  const casePurse = props.purse(); casePurse.position.set(0.5, 1.253, 0.02); tc.add(casePurse);
  const casePainting = props.painting(0.98, 0.72); casePainting.position.set(0, 1.03, -0.12); casePainting.rotation.x = -0.12; casePainting.scale.setScalar(0.92); tc.add(casePainting);
  // side table with lantern; sword hung on the wall above
  const [sx, sz] = SPOTS.side, st = grp(scene, sx, 0, sz);
  box(st, 0, 0.74, 0, 0.9, 0.04, 0.5, wd); for (const a of [-1, 1]) for (const b of [-1, 1]) leg(st, a * 0.4, b * 0.2, 0.72, wd, 0.03); box(st, 0, 0.18, 0, 0.78, 0.025, 0.36, wd, { cast: false }); box(st, 0, 0.64, 0, 0.82, 0.1, 0.42, wd);
  solid(sx, sz, 1.0, 0.6);
  const lan = props.lantern(); lan.position.set(sx - 0.1, 0.76, sz + 0.02); scene.add(lan);
  const sw = props.sword(); sw.position.set(sx - 0.25, 1.62, z0 + 0.06); sw.rotation.z = 0.12; scene.add(sw);
  for (const dx of [-0.2, 0.3]) cyl(scene, sx + dx, 1.585 + (dx + 0.25) * 0.12, z0 + 0.04, 0.008, 0.008, 0.08, mats.iron, 6).rotation.x = Math.PI / 2;
  // bookcase + chair + crate for lived-in clutter
  const bc = grp(scene, part - 0.3, 0, -2.4); box(bc, 0, 1.0, 0, 0.36, 2.0, 1.3, wd, { rot: true }); 
  const bookCols = [0x4a2420, 0x26382e, 0x2b2d42, 0x5a4a2a, 0x3b2a36, 0x6a5a48];
  for (let sh = 0; sh < 4; sh++) { box(bc, -0.19, 0.28 + sh * 0.46 + 0.19, 0, 0.02, 0.4, 1.2, plain(0x0c0a08, 1), { cast: false }); let z = -0.56; while (z < 0.5) { const t = R.range(0.03, 0.07), hh = R.range(0.24, 0.34); if (R() < 0.82) { const b = box(bc, -0.2 - R.range(0, 0.02), 0.28 + sh * 0.46 + hh / 2, z + t / 2, 0.2, hh, t, plain(R.pick(bookCols), 0.85), { cast: false }); if (R() < 0.12) b.rotation.x = 0.18; } z += t + 0.004; } box(bc, -0.18, 0.27 + sh * 0.46, 0, 0.03, 0.025, 1.22, wd, { cast: false }); }
  solid(part - 0.3, -2.4, 0.5, 1.4);
  const chair = (x, z, ry, m = wd) => { const c = grp(scene, x, 0, z); c.rotation.y = ry;
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.21, 0.035, 20), m); seat.scale.set(1, 1, 0.95); seat.position.y = 0.45; seat.castShadow = seat.receiveShadow = true; c.add(seat);
    for (const a of [-1, 1]) { const f = leg(c, a * 0.16, 0.15, 0.44, m, 0.022); f.rotation.z = a * -0.06; const bk = cyl(c, a * 0.17, 0.5, -0.17, 0.02, 0.024, 1.0, m, 8); bk.rotation.x = -0.09; bk.rotation.z = a * -0.03; box(c, 0, 0.2, a * 0.0 + (a < 0 ? -0.16 : 0.15), 0.3, 0.018, 0.018, m, { cast: false }); }
    for (const [y, w] of [[0.98, 0.42], [0.83, 0.38]]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, y > 0.9 ? 0.085 : 0.05, 16, 1, true, -w / 2, w), m); r.position.set(0, y, 0.3 - 0.09 * y); r.rotation.y = Math.PI; r.material.side = THREE.DoubleSide; r.castShadow = true; c.add(r); }
    for (const dx of [-0.08, 0, 0.08]) { const sp = cyl(c, dx, 0.66, -0.185, 0.009, 0.009, 0.4, m, 6); sp.rotation.x = -0.09; }
    solids.push([x - 0.25, x + 0.25, z - 0.25, z + 0.25]); };
  chair(-5.2, -1.75, 1.45);
  // rug + trapdoor
  const rug = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.018, 2.25), [0, 0, 0, 0, 0, 0].map((_, i) => i === 2 ? new THREE.MeshStandardMaterial({ map: rugTex(), roughness: 0.95, normalMap: M('cloth').normalMap, normalScale: new THREE.Vector2(0.6, 0.6) }) : plain(0x3a1815, 1)));
  rug.receiveShadow = true; rug.castShadow = true; scene.add(rug);
  const hatch = grp(scene, rx, 0, rz - TD / 2); // hinge on north edge
  const lid = box(hatch, 0, -0.035, TD / 2, TD - 0.02, 0.07, TD - 0.02, M('floorPlanks', { color: 0xc9b9a4 }));
  for (const s of [-1, 1]) box(hatch, s * 0.38, 0.003, TD / 2, 0.05, 0.012, TD - 0.1, mats.iron);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.009, 6, 18), mats.iron); ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.012, TD - 0.16); hatch.add(ring);
  const shaftDark = plain(0x050403, 1);
  box(scene, rx, -1.3, rz, TD + 0.3, 2.4, TD + 0.3, new THREE.MeshStandardMaterial({ color: 0x1a1612, side: THREE.BackSide, roughness: 1 }), { cast: false });
  for (let i = 0; i < 6; i++) box(scene, rx, -0.3 - i * 0.26, rz + 0.4 - i * 0.2, TD - 0.1, 0.05, 0.24, mats.beam, { cast: false });

  // ---- kitchen ----
  const [tx, tz] = SPOTS.table, kt = grp(scene, tx, 0, tz);
  box(kt, 0, 0.76, 0, 1.5, 0.05, 0.85, mats.paleWood, { rot: true, tile: 0.9 }); for (const a of [-1, 1]) for (const b of [-1, 1]) leg(kt, a * 0.66, b * 0.34, 0.74, mats.paleWood, 0.045); for (const b of [-1, 1]) box(kt, 0, 0.16, b * 0.34, 1.3, 0.04, 0.04, mats.paleWood, { cast: false }); box(kt, 0, 0.16, 0, 0.04, 0.04, 0.68, mats.paleWood, { cast: false }); box(kt, 0, 0.67, 0, 1.36, 0.1, 0.72, mats.paleWood);
  solid(tx, tz, 1.5, 0.85); chair(tx - 0.3, tz + 0.85, Math.PI + 0.3, mats.paleWood); chair(tx + 0.5, tz - 0.8, -0.2, mats.paleWood);
  const lunch = props.sack(); lunch.position.set(tx - 0.3, 0.785, tz + 0.05); scene.add(lunch);
  const garlic = props.garlic(); garlic.position.set(tx + 0.25, 0.785, tz - 0.12); scene.add(garlic);
  sph(scene, tx + 0.5, 0.80, tz + 0.2, 0.11, plain(0xd8d2c4, 0.35), 1, 0.25, 1, 20); cyl(scene, tx + 0.1, 0.83, tz + 0.25, 0.035, 0.03, 0.09, plain(0x8a8f8a, 0.4, 0.8), 12);
  // counter with stone sink + hand pump under the north window
  const ct = grp(scene, 2.55, 0, z0 + 0.36); box(ct, 0, 0.43, 0, 2.3, 0.86, 0.62, M('darkWood', { color: 0xb9b3a2 }), { rot: true }); box(ct, 0, 0.89, 0.01, 2.4, 0.06, 0.68, mats.stone, { tile: 2 });
  box(ct, 0.25, 0.93, 0.02, 0.7, 0.03, 0.44, plain(0x23211f, 0.6, 0.3)); const pump = grp(ct, 0.25, 0.92, -0.22); cyl(pump, 0, 0.16, 0, 0.035, 0.045, 0.32, mats.iron, 10); const sp = cyl(pump, 0, 0.26, 0.09, 0.018, 0.022, 0.18, mats.iron, 8); sp.rotation.x = 1.2; const hd = box(pump, 0, 0.4, -0.1, 0.02, 0.03, 0.34, mats.iron); hd.rotation.x = -0.5;
  for (const dx of [-0.55, 0.55]) { box(ct, dx, 0.43, 0.315, 0.5, 0.64, 0.012, M('darkWood', { color: 0xa39d8d }), { rot: true, cast: false }); sph(ct, dx + 0.17, 0.5, 0.33, 0.015, mats.brass, 1, 1, 1, 8); }
  solid(2.55, z0 + 0.36, 2.4, 0.72);
  // hearth and chimney breast (north-east corner); the flue connects to the studio far below
  const [hx, hz] = SPOTS.hearth, hb = grp(scene, hx, 0, hz), br = mats.brick;
  box(hb, -0.62, h / 2, 0, 0.36, h, 0.9, br, { tile: 1 }); box(hb, 0.62, h / 2, 0, 0.36, h, 0.9, br, { tile: 1 }); box(hb, 0, 1.3 + (h - 1.3) / 2, 0, 0.9, h - 1.3, 0.9, br, { tile: 1 });
  box(hb, 0, 0.65, -0.4, 0.9, 1.3, 0.08, plain(0x050404, 1), { cast: false }); box(hb, 0, 0.05, 0.3, 1.7, 0.1, 1.5, mats.stone, { tile: 1.5 }); box(hb, 0, 1.36, 0.1, 1.75, 0.1, 1.15, mats.beam, { tile: 0.8 });
  const pot = grp(hb, 0.05, 0.1, 0.05); const pb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 12, 0, 6.283, Math.PI * 0.28, Math.PI * 0.72), mats.iron); pb.position.y = 0.2; pb.castShadow = true; pot.add(pb); const prim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.014, 6, 20), mats.iron); prim.rotation.x = Math.PI / 2; prim.position.y = 0.33; pot.add(prim);
  for (let i = 0; i < 3; i++) { const l = cyl(hb, -0.25 + i * 0.12, 0.14, 0.1 + (i % 2) * 0.1, 0.035, 0.04, 0.5, M('bark'), 7); l.rotation.z = Math.PI / 2 + R.range(-0.2, 0.2); l.rotation.y = R.range(-0.4, 0.4); }
  solid(hx, hz, 1.7, 1.0);
  // wall shelf with jars, hanging pans
  const shf = grp(scene, part + 0.2, 1.5, 2.2); box(shf, 0, 0, 0, 0.22, 0.03, 1.6, mats.paleWood); box(shf, 0, 0.45, 0, 0.22, 0.03, 1.6, mats.paleWood);
  const jar = [plain(0x70806a, 0.15, 0, { transparent: true, opacity: 0.55 }), plain(0x8a6a48, 0.6), plain(0xc9c2ae, 0.4), plain(0x5a3a2a, 0.5)];
  for (const y of [0.015, 0.465]) for (let z = -0.7; z < 0.72; z += R.range(0.14, 0.24)) { const hh = R.range(0.1, 0.22), r = R.range(0.035, 0.06); const j = cyl(shf, R.range(-0.03, 0.03), y + hh / 2, z, r, r, hh, R.pick(jar), 12); j.castShadow = false; }
  for (let i = 0; i < 3; i++) { const p = grp(scene, x1 - 0.03, 1.75 - i * 0.02, -1.4 + i * 0.5); const pan = cyl(p, -0.02, -0.25, 0, 0.13 + i * 0.02, 0.11 + i * 0.02, 0.04, mats.iron, 18); pan.rotation.z = Math.PI / 2; box(p, -0.02, -0.02, 0, 0.012, 0.24, 0.025, mats.iron); }
  const calT = canvasTex(128, 180, (x, W, H) => { x.fillStyle = '#c9bc98'; x.fillRect(0, 0, W, H); x.fillStyle = '#6a2a22'; x.fillRect(0, 0, W, 34); x.fillStyle = '#e8dcc0'; x.font = 'bold 15px Georgia'; x.textAlign = 'center'; x.fillText('MUMBERBUR', W / 2, 23); x.fillStyle = '#3a3226'; x.font = '10px Georgia'; for (let i = 0; i < 30; i++) x.fillText(String(i + 1), 16 + (i % 7) * 16, 56 + Math.floor(i / 7) * 24); x.strokeStyle = '#8a2a20'; x.lineWidth = 2; x.beginPath(); x.arc(16 + 6 * 16, 52 + 24, 9, 0, 6.3); x.stroke(); });
  const cal = plane(scene, x1 - 0.012, 1.55, -0.2, 0.3, 0.42, new THREE.MeshStandardMaterial({ map: calT, roughness: 0.95 }), { ry: -Math.PI / 2, recv: true }); cal.rotation.z = 0.03;
  const circles = [], dress = dressInterior(scene, ROOM, solid, circles);
  // dust motes
  const mn = 260, mp = new Float32Array(mn * 3); for (let i = 0; i < mn; i++) { mp[i * 3] = R.range(x0, x1); mp[i * 3 + 1] = R.range(0.1, h); mp[i * 3 + 2] = R.range(z0, z1); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ color: 0xffe2b0, size: 0.012, map: props.glowSprite(0xffffff, 1).material.map, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(motes);

  const lower = kwin.userData.lower;
  const zone = {
    name: 'house', scene, dark: false, ambience: 'house',
    env: { sat: 1.14, warm: 0.3, exposure: 1.0, rays: 0, bloom: 0.3, ao: 1.0 },
    spawn: { window: [4.9, HOUSE.win.z, Math.PI / 2], trapdoor: [rx, rz + 1.5, 0], hearth: [hx - 0.1, hz + 1.5, Math.PI] },
    groundY: () => 0, surface: (x, z) => (Math.abs(x - rx) < 1.65 && Math.abs(z - rz) < 1.1 && !zone._moved ? 'rug' : 'wood'),
    roomAt: (x) => (x > part ? 'kitchen' : 'living'),
    blocked(x, z, r) {
      if (x < x0 + r || x > x1 - r || z < z0 + r || z > z1 - r) return true;
      for (const b of solids) if (x > b[0] - r && x < b[1] + r && z > b[2] - r && z < b[3] + r) return true;
      for (const c of circles) { const dx = x - c[0], dz = z - c[1], rr = c[2] + r; if (dx * dx + dz * dz < rr * rr) return true; }
      if (zone._open && Math.abs(x - rx) < TD / 2 - 0.05 && Math.abs(z - rz) < TD / 2 - 0.05) return true;
      return false;
    },
    interactables: [
      { id: 'climbout', pos: new THREE.Vector3(x1 - 0.2, 1.5, HOUSE.win.z), r: 1.7, label: () => 'Climb out through the window' },
      { id: 'lunch', pos: new THREE.Vector3(tx - 0.3, 0.95, tz + 0.05), r: 1.6, label: (s) => (s.items.lunch === 'home' ? 'Take the sack lunch' : null) },
      { id: 'garlic', pos: new THREE.Vector3(tx + 0.25, 0.85, tz - 0.12), r: 1.6, label: (s) => (s.items.garlic === 'home' ? 'Take the garlic' : null) },
      { id: 'calendar', pos: new THREE.Vector3(x1 - 0.1, 1.55, -0.2), r: 1.4, label: () => 'Read the calendar' },
      { id: 'clock', pos: new THREE.Vector3(x0 + 0.5, 1.4, 1.28), r: 1.5, label: () => 'Start the clock' },
      { id: 'hearth', pos: new THREE.Vector3(hx, 0.8, hz + 0.6), r: 1.6, label: () => 'Look up the chimney' },
      { id: 'lantern', pos: new THREE.Vector3(sx - 0.1, 0.9, sz), r: 1.7, label: (s) => (s.items.lantern === 'home' ? 'Take the brass lantern' : null) },
      { id: 'sword', pos: new THREE.Vector3(sx - 0.1, 1.62, z0 + 0.1), r: 1.9, label: (s) => (s.items.sword === 'home' ? 'Take the sword' : null) },
      { id: 'case', pos: new THREE.Vector3(cx, 1.3, cz + 0.4), r: 1.8, label: (s) => (s.items.painting === 'inv' ? 'Place the painting in the trophy case' : 'Examine the trophy case') },
      { id: 'gothic', pos: new THREE.Vector3(x0 + 0.2, 1.4, 0), r: 1.7, label: () => 'Examine the nailed door' },
      { id: 'rug', pos: new THREE.Vector3(rx, 0.1, rz), r: 2.0, label: (s) => (!s.flags.rug ? 'Drag the rug aside' : !s.flags.trap ? 'Lift the trapdoor' : 'Descend into the dark') },
    ],
    _rugA: 0, _rugT: 0, _hatchA: 0, _hatchT: 0, _winA: 1, _moved: false, _open: false,
    refresh(s) {
      lunch.visible = s.items.lunch === 'home'; garlic.visible = s.items.garlic === 'home'; lan.visible = s.items.lantern === 'home'; sw.visible = s.items.sword === 'home';
      casePainting.visible = s.items.painting === 'case';
      zone._rugT = s.flags.rug ? 1 : 0; zone._hatchT = s.flags.trap ? 1 : 0; zone._moved = !!s.flags.rug; zone._open = !!s.flags.trap;
      zone._drawT = 0; dress.battery.visible = false; casePurse.visible = false;
    },
    _drawA: 0, _drawT: 0,
    snap() { zone._rugA = zone._rugT; zone._hatchA = zone._hatchT; zone._drawA = zone._drawT; },
    _d: -1,
    update(dt, t, player, s) {
      const d = duskOf(s); if (Math.abs(d - zone._d) > 0.004) { zone._d = d; aimSun(d); sun.position.copy(SUN).multiplyScalar(30); sun.color.setRGB(1, 0.85 - 0.33 * d, 0.64 - 0.36 * d); sun.intensity = 9 - 3.5 * d; hemiI.intensity = 0.5 - 0.22 * d; shaftM.opacity = 0.11 * (1 - 0.65 * d); for (const m of views) m.color.setRGB(2.6 - 1.2 * d, 2.5 - 1.5 * d, 2.2 - 1.5 * d); }
      zone._rugA += (zone._rugT - zone._rugA) * Math.min(1, dt * 2.2); const a = zone._rugA, e = a * a * (3 - 2 * a);
      rug.position.set(rx + e * 2.05, 0.012 + Math.sin(e * Math.PI) * 0.05, rz + e * 1.75); rug.rotation.y = e * 0.5; rug.rotation.z = Math.sin(e * Math.PI) * 0.05;
      zone._hatchA += (zone._hatchT - zone._hatchA) * Math.min(1, dt * 2.5); hatch.rotation.x = -zone._hatchA * 1.75;
      lower.position.y = -0.35 + 0.66; zone._drawA += (zone._drawT - zone._drawA) * Math.min(1, dt * 5); dress.drawer.position.z = 0.12 + zone._drawA * 0.24;
      motes.rotation.y = Math.sin(t * 0.05) * 0.1; motes.position.y = Math.sin(t * 0.2) * 0.05;
    },
  };
  return zone;
}
