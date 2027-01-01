// Exterior of the white house. Front (boarded) door faces west (-x); the kitchen window is on the east wall.
import * as THREE from 'three';
import { mats, plain, box, grp, plane, wall, M, cyl } from '../engine/mats.js';
import { grimeTex } from '../engine/textures.js';
import { rng } from '../engine/noise.js';
import { foliageMat } from './vegetation.js';

export const HOUSE = { hw: 6, hd: 4, base: 0.5, top: 3.9, ridge: 7.0, win: { z: 1.6, y0: 1.35, y1: 2.75, w: 1.1 } };

export function windowUnit(parent, { w = 1.1, h = 1.4, boarded = false, seed = 1, sash = true, backing = true } = {}) {
  // built in the XY plane facing +z (outside), origin at the opening centre
  const g = grp(parent), t = mats.trim, R = rng(seed);
  for (const s of [-1, 1]) { box(g, s * (w / 2 + 0.06), 0, 0.03, 0.12, h + 0.24, 0.1, t); }
  box(g, 0, h / 2 + 0.07, 0.03, w + 0.3, 0.14, 0.12, t); box(g, 0, h / 2 + 0.16, 0.05, w + 0.4, 0.05, 0.16, t);
  box(g, 0, -h / 2 - 0.05, 0.06, w + 0.34, 0.08, 0.2, t);
  const mk = (name, y) => {
    const s = grp(g, 0, y, -0.03); s.name = name; const hh = h / 2;
    for (const sx of [-1, 1]) box(s, sx * (w / 2 - 0.025), 0, 0, 0.05, hh, 0.04, t);
    for (const sy of [-1, 1]) box(s, 0, sy * (hh / 2 - 0.025), 0, w, 0.05, 0.04, t);
    box(s, 0, 0, 0, 0.025, hh, 0.03, t); 
    const gl = plane(s, 0, 0, 0, w - 0.08, hh - 0.08, mats.glass); gl.renderOrder = 2;
    return s;
  };
  if (sash) { g.userData.upper = mk('upper', h / 4); g.userData.lower = mk('lower', -h / 4); g.userData.lower.position.z = -0.07; }
  if (backing) box(g, 0, 0, -0.16, w, h, 0.02, plain(0x040404, 1), { cast: false }).name = 'dark';
  if (boarded) for (let i = 0; i < 4; i++) {
    const b = box(g, R.range(-0.04, 0.04), -h / 2 + 0.2 + i * (h - 0.3) / 3 + R.range(-0.05, 0.05), 0.11, w + 0.42 + R.range(-0.1, 0.1), 0.17, 0.028, mats.boards, { tile: 0.5, rot: true });
    b.rotation.z = R.range(-0.09, 0.09);
    for (const sx of [-1, 1]) cyl(b, sx * (w / 2 + 0.1), 0, 0.016, 0.008, 0.008, 0.006, mats.iron, 6).rotation.x = Math.PI / 2;
  }
  return g;
}

export function buildHouseExterior(parent) {
  const g = grp(parent), { hw, hd, base, top, ridge, win } = HOUSE, sd = mats.siding, R = rng(77);
  // foundation
  box(g, 0, base / 2 - 0.2, 0, hw * 2 + 0.24, base + 0.4, hd * 2 + 0.24, mats.stone, { tile: 2.4 });
  // walls with real openings so the boards and glass sit in depth
  const wy = { y0: win.y0, y1: win.y1 };
  wall(g, 'z', -hw, -hd, hd, base, top, 0.22, sd, [{ a: -2.95, b: -1.85, ...wy }, { a: -0.6, b: 0.6, y0: base, y1: 2.72 }, { a: 1.85, b: 2.95, ...wy }]);
  wall(g, 'z', hw, -hd, hd, base, top, 0.22, sd, [{ a: win.z - 0.55, b: win.z + 0.55, ...wy }]);
  wall(g, 'x', hd, -hw, hw, base, top, 0.22, sd, [{ a: -4.05, b: -2.95, ...wy }, { a: -1.05, b: 0.05, ...wy }]);
  wall(g, 'x', -hd, -hw, hw, base, top, 0.22, sd, [{ a: -3.05, b: -1.95, ...wy }, { a: 2.05, b: 3.15, ...wy }]);
  const wc = (win.y0 + win.y1) / 2;
  const place = (x, z, ry, o) => { const w = windowUnit(g, o); w.position.set(x, wc, z); w.rotation.y = ry; return w; };
  place(-hw - 0.11, -2.4, -Math.PI / 2, { boarded: true, seed: 1 }); place(-hw - 0.11, 2.4, -Math.PI / 2, { boarded: true, seed: 2 });
  place(-3.5, hd + 0.11, 0, { boarded: true, seed: 3 }); place(-0.5, hd + 0.11, 0, { boarded: true, seed: 4 });
  place(-2.5, -hd - 0.11, Math.PI, { boarded: true, seed: 5 }); place(2.6, -hd - 0.11, Math.PI, { boarded: true, seed: 6 });
  const kw = place(hw + 0.11, win.z, Math.PI / 2, { seed: 7 }); kw.name = 'kitchenWindow';
  // trim: corner boards, water table, frieze
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { box(g, sx * (hw + 0.12), (base + top) / 2, sz * (hd + 0.02), 0.05, top - base, 0.26, mats.trim); box(g, sx * (hw + 0.02), (base + top) / 2, sz * (hd + 0.12), 0.26, top - base, 0.05, mats.trim); }
  for (const sz of [-1, 1]) { box(g, 0, base + 0.07, sz * (hd + 0.13), hw * 2 + 0.3, 0.14, 0.05, mats.trim); box(g, 0, top - 0.12, sz * (hd + 0.13), hw * 2 + 0.3, 0.24, 0.05, mats.trim); }
  for (const sx of [-1, 1]) { box(g, sx * (hw + 0.13), base + 0.07, 0, 0.05, 0.14, hd * 2 + 0.3, mats.trim); }
  // gables (west/east) — ridge runs east-west
  const rise = ridge - top, half = hd + 0.11;
  for (const sx of [-1, 1]) {
    const s = new THREE.Shape(); s.moveTo(-half, 0); s.lineTo(half, 0); s.lineTo(0, rise); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false });
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.2, uv.getY(i) / 1.2);
    const m = new THREE.Mesh(geo, sd); m.rotation.y = Math.PI / 2; m.position.set(sx * hw - 0.11, top, 0); m.castShadow = m.receiveShadow = true; g.add(m);
    // attic window + rake boards
    const aw = windowUnit(g, { w: 0.62, h: 0.8, seed: 9 + sx, sash: true }); aw.position.set(sx * (hw + 0.12), top + 1.05, 0); aw.rotation.y = sx * Math.PI / 2;
    const ang = Math.atan2(rise, half), sl = Math.hypot(rise, half + 0.45);
    for (const sz of [-1, 1]) { const rb = box(g, sx * (hw + 0.42), top + rise / 2 - 0.02, sz * (half + 0.45) / 2, 0.05, 0.2, sl + 0.1, mats.trim); rb.rotation.x = sz * ang; }
    box(g, sx * (hw + 0.13), top - 0.02, 0, 0.05, 0.16, hd * 2 + 0.3, mats.trim);
  }
  // roof slabs with overhang
  const run = hd + 0.5, ang = Math.atan2(rise, hd + 0.11), sl = run / Math.cos(ang), shing = mats.shingles;
  for (const sz of [-1, 1]) {
    const r = box(g, 0, top + (run * Math.tan(ang)) / 2 - 0.16 + 0.1, sz * run / 2, hw * 2 + 0.95, 0.09, sl, shing, { tile: 1.5 });
    r.rotation.x = sz * ang;
    const u = box(g, 0, top + (run * Math.tan(ang)) / 2 - 0.22 + 0.1, sz * run / 2, hw * 2 + 0.9, 0.05, sl - 0.04, mats.boards); u.rotation.x = sz * ang;
    box(g, 0, top - 0.2, sz * (run + 0.0), hw * 2 + 0.95, 0.16, 0.04, mats.trim); // fascia
  }
  box(g, 0, top + run * Math.tan(ang) - 0.13 + 0.1, 0, hw * 2 + 0.98, 0.07, 0.3, plain(0x2c2a27, 0.8, 0.2));
  // chimney
  box(g, 4.6, 5.0, -3.2, 1.0, 5.6, 1.0, mats.brick, { tile: 1.0 });
  box(g, 4.6, 7.85, -3.2, 1.2, 0.14, 1.2, mats.stone); box(g, 4.6, 8.0, -3.2, 0.7, 0.2, 0.7, plain(0x1a1614, 1));
  // front door (west), nailed boards, stoop
  const d = grp(g, -hw - 0.02, base, 0); d.rotation.y = -Math.PI / 2;
  box(d, 0, 1.1, -0.06, 1.2, 2.2, 0.07, mats.door, { rot: true });
  for (const [px, py, pw, ph] of [[-0.28, 1.6, 0.4, 0.8], [0.28, 1.6, 0.4, 0.8], [-0.28, 0.6, 0.4, 0.75], [0.28, 0.6, 0.4, 0.75]]) box(d, px, py, -0.03, pw, ph, 0.03, mats.door, { rot: true });
  cyl(d, 0.47, 1.08, 0.0, 0.03, 0.03, 0.06, mats.brass, 12).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) box(d, s * 0.68, 1.14, 0.03, 0.16, 2.4, 0.12, mats.trim);
  box(d, 0, 2.33, 0.03, 1.56, 0.18, 0.14, mats.trim); box(d, 0, 2.45, 0.05, 1.7, 0.06, 0.2, mats.trim);
  for (let i = 0; i < 5; i++) {
    const b = box(d, R.range(-0.05, 0.05), 0.35 + i * 0.44 + R.range(-0.05, 0.05), 0.1, 1.62 + R.range(-0.12, 0.12), 0.19, 0.03, mats.boards, { tile: 0.5, rot: true }); b.rotation.z = R.range(-0.12, 0.12);
    for (const sx of [-1, 1]) for (const dx of [0, 0.07]) cyl(b, sx * (0.7 - dx), R.range(-0.04, 0.04), 0.017, 0.008, 0.008, 0.006, mats.iron, 6).rotation.x = Math.PI / 2;
  }
  box(g, -hw - 0.75, 0.3, 0, 1.2, 0.2, 2.0, mats.stone, { tile: 2.6 }); box(g, -hw - 1.2, 0.1, 0, 1.3, 0.2, 2.4, mats.stone, { tile: 2.6 });
  // grime skirts
  const gm = new THREE.MeshStandardMaterial({ map: grimeTex(), transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const skirt = (x, z, len, ry) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.5), gm.clone()); p.material.map = grimeTex().clone(); p.material.map.repeat.set(len / 4, 1); p.material.map.needsUpdate = true; p.position.set(x, base + 0.75, z); p.rotation.y = ry; p.receiveShadow = true; p.renderOrder = 1; g.add(p); };
  skirt(0, hd + 0.115, hw * 2, 0); skirt(0, -hd - 0.115, hw * 2, Math.PI); skirt(hw + 0.115, 0, hd * 2, Math.PI / 2); skirt(-hw - 0.115, 0, hd * 2, -Math.PI / 2);
  // ivy creeping up the north-west corner and the chimney side
  const ivy = foliageMat('ivy', { sway: 0.01, translucency: 0.15, color: 0x8f9c80 }), cards = [];
  const vine = (x0, z0, ax, n, hmax, nx, nz) => { for (let i = 0; i < n; i++) { const t = Math.pow(R(), 1.4), along = R.range(-1, 1) * (1 - t) * 2.2; cards.push({ x: x0 + (ax === 'x' ? along : 0) + nx * 0.03, y: base - 0.3 + t * hmax, z: z0 + (ax === 'z' ? along : 0) + nz * 0.03, s: R.range(0.6, 1.0), ry: Math.atan2(nx, nz), rz: R() * 6.283 }); } };
  vine(-hw + 1.6, -hd - 0.14, 'x', 46, 3.6, 0, -1); vine(-hw - 0.14, -hd + 1.4, 'z', 30, 3.0, -1, 0); vine(hw + 0.14, -hd + 1.5, 'z', 36, 3.3, 1, 0); vine(2.2, hd + 0.14, 'x', 30, 2.6, 0, 1);
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), ivy, cards.length), o = new THREE.Object3D();
  cards.forEach((c, i) => { o.position.set(c.x, c.y, c.z); o.rotation.set(0, c.ry, c.rz, 'YXZ'); o.scale.setScalar(c.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  im.receiveShadow = true; im.userData.noAO = true; g.add(im);
  return g;
}
