// Interactive object models. Each builder returns a Group with its origin at the object's base.
import * as THREE from 'three';
import { mats, plain, box, cyl, sph, grp, M } from '../engine/mats.js';
import { paintingTex, leafletTex, glowTex } from '../engine/textures.js';

const lathe = (pts, mat, seg = 24) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat); m.castShadow = m.receiveShadow = true; return m; };

export const lanternGlow = new THREE.MeshStandardMaterial({ color: 0x2a2416, emissive: 0xffb25a, emissiveIntensity: 0, roughness: 0.4 });
export function lantern() {
  const g = new THREE.Group(), brass = mats.brass;
  g.add(lathe([[0, 0], [0.075, 0], [0.08, 0.012], [0.08, 0.05], [0.07, 0.06], [0.062, 0.075], [0, 0.075]], brass));
  const globe = lathe([[0.045, 0.075], [0.058, 0.1], [0.06, 0.15], [0.05, 0.2], [0.04, 0.215]], new THREE.MeshPhysicalMaterial({ color: 0xfff2d8, roughness: 0.08, transmission: 0.9, thickness: 0.01, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  globe.castShadow = false; g.add(globe);
  const bulb = sph(g, 0, 0.135, 0, 0.024, lanternGlow, 1, 1.5, 1, 12); bulb.castShadow = false;
  cyl(g, 0, 0.095, 0, 0.012, 0.016, 0.04, brass, 8);
  g.add(lathe([[0.04, 0.215], [0.066, 0.222], [0.07, 0.235], [0.05, 0.262], [0.022, 0.275], [0.02, 0.29], [0, 0.292]], brass).translateY(0));
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; const w = cyl(g, Math.cos(a) * 0.066, 0.148, Math.sin(a) * 0.066, 0.0028, 0.0028, 0.16, brass, 5); w.castShadow = false; }
  for (const y of [0.11, 0.18]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.0028, 5, 24), brass); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.004, 6, 24, Math.PI), brass); bail.position.y = 0.225; bail.rotation.y = 0.2; g.add(bail);
  box(g, 0.082, 0.04, 0, 0.012, 0.02, 0.022, mats.iron); // switch
  // finer work: feet, vent slots in the cap, reflector, wire guard crossings, maker's plate
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; sph(g, Math.cos(a) * 0.062, 0.004, Math.sin(a) * 0.062, 0.012, brass, 1, 0.6, 1, 8); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, s = box(g, Math.cos(a) * 0.058, 0.246, Math.sin(a) * 0.058, 0.004, 0.02, 0.012, plain(0x0a0806, 1), { cast: false }); s.rotation.y = -a; }
  const refl = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8, 0, Math.PI, 0.5, 2.1), plain(0xd8d2c0, 0.2, 1, { side: THREE.DoubleSide })); refl.position.set(0, 0.135, -0.012); refl.castShadow = false; g.add(refl);
  for (const ry of [0.4, 1.97]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.0022, 4, 20, Math.PI), brass); w.position.y = 0.215; w.rotation.set(Math.PI, ry, 0); w.scale.y = 1.3; w.castShadow = false; g.add(w); }
  box(g, 0, 0.035, 0.079, 0.03, 0.016, 0.003, plain(0x6a5424, 0.5, 0.8), { cast: false }); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 5, 12), brass); ring.position.set(0, 0.305, 0); g.add(ring);
  return g;
}

export function sword() {
  const g = new THREE.Group();
  const s = new THREE.Shape(); s.moveTo(0, -0.028); s.lineTo(0.62, -0.022); s.lineTo(0.8, 0); s.lineTo(0.62, 0.022); s.lineTo(0, 0.028); s.closePath();
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xc9d2d8, metalness: 1, roughness: 0.22, emissive: 0x3a7dff, emissiveIntensity: 0 });
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.012, bevelSegments: 2 }), bladeMat);
  blade.position.z = -0.001; blade.castShadow = true; g.add(blade);
  box(g, 0.3, 0, 0, 0.6, 0.006, 0.004, plain(0x7c858c, 0.3, 1)); // fuller
  const guard = box(g, -0.012, 0, 0, 0.022, 0.2, 0.026, mats.brass);
  for (const y of [-0.1, 0.1]) sph(g, -0.012, y, 0, 0.018, mats.brass, 1, 1, 1, 10);
  const grip = cyl(g, -0.09, 0, 0, 0.015, 0.017, 0.14, M('cloth', { color: 0x3a2618 }), 10); grip.rotation.z = Math.PI / 2;
  sph(g, -0.175, 0, 0, 0.026, mats.brass, 1, 1, 0.8, 12);
  // wire-bound grip, flared quillons with a langet, peened pommel, a second fuller line and a ricasso
  for (let i = 0; i < 9; i++) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.0165, 0.0022, 4, 10), plain(0x8a8f92, 0.4, 1)); w.rotation.y = Math.PI / 2; w.position.x = -0.03 - i * 0.015; g.add(w); }
  for (const sy of [-1, 1]) { const q = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.05, 8), mats.brass); q.position.set(-0.012, sy * 0.118, 0); q.rotation.z = sy > 0 ? 0 : Math.PI; g.add(q); }
  box(g, 0.02, 0, 0, 0.045, 0.03, 0.012, mats.brass); cyl(g, -0.2, 0, 0, 0.007, 0.007, 0.012, mats.brass, 8).rotation.z = Math.PI / 2;
  box(g, 0.08, 0, 0, 0.1, 0.05, 0.009, plain(0x9aa2a8, 0.35, 1)); for (const z of [-0.0035, 0.0035]) box(g, 0.36, 0, z, 0.5, 0.002, 0.001, plain(0xe8eef2, 0.15, 1), { cast: false });
  g.userData.blade = bladeMat;
  return g;
}

export function sack() {
  const g = new THREE.Group(), m = M('cloth', { color: 0x7a5c3a });
  const geo = new THREE.SphereGeometry(0.16, 20, 14), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + 0.1 * Math.sin(x * 40 + y * 23) + 0.08 * Math.sin(z * 35); const sq = y > 0.05 ? 1 - (y - 0.05) * 3.2 : 1; p.setXYZ(i, x * k * sq, Math.max(y * 1.25, -0.13), z * k * sq * 0.8); }
  geo.computeVertexNormals(); const b = new THREE.Mesh(geo, m); b.position.y = 0.13; b.castShadow = true; g.add(b);
  cyl(g, 0, 0.33, 0, 0.065, 0.03, 0.07, m, 10); const tie = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.006, 5, 14), plain(0x2c2118, 0.9)); tie.rotation.x = Math.PI / 2; tie.position.y = 0.298; g.add(tie);
  return g;
}

export function painting(w = 1.15, h = 0.85) {
  const g = new THREE.Group(), gold = M('metal', { color: 0x6e5424, metal: 0.4, rough: 1 });
  const c = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: paintingTex(), roughness: 0.55 })); c.position.z = 0.02; c.receiveShadow = true; g.add(c);
  box(g, 0, 0, 0, w + 0.02, h + 0.02, 0.03, mats.wood);
  const f = 0.085;
  for (const s of [-1, 1]) {
    box(g, 0, s * (h / 2 + f / 2), 0.03, w + f * 2, f, 0.05, gold); box(g, s * (w / 2 + f / 2), 0, 0.03, f, h, 0.05, gold);
    box(g, 0, s * (h / 2 + f * 0.25), 0.058, w + f, f * 0.3, 0.02, gold); box(g, s * (w / 2 + f * 0.25), 0, 0.058, f * 0.3, h + f * 0.5, 0.02, gold);
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) sph(g, sx * (w / 2 + f / 2), sy * (h / 2 + f / 2), 0.055, 0.03, gold, 1, 1, 0.6, 10);
  return g;
}

export function garlic() {
  const g = new THREE.Group(), m = plain(0xe6dfcd, 0.7);
  const geo = new THREE.SphereGeometry(0.045, 16, 12), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x); const k = 1 + 0.09 * Math.cos(a * 6); p.setXYZ(i, x * k, y * 0.85 + (y > 0.03 ? (y - 0.03) * 0.9 : 0), z * k); }
  geo.computeVertexNormals(); const b = new THREE.Mesh(geo, m); b.position.y = 0.04; b.castShadow = true; g.add(b);
  cyl(g, 0, 0.095, 0, 0.004, 0.009, 0.04, plain(0xb9a983, 0.9), 6);
  return g;
}

export function purse() {
  const g = new THREE.Group(), m = M('cloth', { color: 0x4a3524 }), silver = plain(0x9aa0a0, 0.45, 1);
  const geo = new THREE.SphereGeometry(0.07, 16, 12), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), sq = y > 0.02 ? 1 - (y - 0.02) * 9 : 1; p.setXYZ(i, x * sq * (1 + 0.1 * Math.sin(y * 90 + x * 60)), Math.max(y, -0.045), z * sq); }
  geo.computeVertexNormals(); const b = new THREE.Mesh(geo, m); b.position.y = 0.045; b.castShadow = true; g.add(b);
  for (const [x, z, r] of [[0.1, 0.03, 0.3], [0.13, -0.04, 1.2], [0.085, -0.07, 2]]) { const c = cyl(g, x, 0.004, z, 0.017, 0.017, 0.004, silver, 14); c.rotation.x = 0.1 * r; }
  return g;
}

export function leaflet() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.2), new THREE.MeshStandardMaterial({ map: leafletTex(), roughness: 0.9, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.004; g.add(m); return g;
}

export function mailbox() {
  const g = new THREE.Group(), tin = M('metal', { color: 0x8d9698, metal: 0.8, rough: 1 });
  box(g, 0, 0.55, 0, 0.1, 1.1, 0.1, mats.beam, { tile: 0.6, rot: true });
  box(g, 0, 1.11, 0, 0.2, 0.03, 0.5, mats.beam, { tile: 0.6 });
  const body = grp(g, 0, 1.125, 0);
  const s = new THREE.Shape(); s.moveTo(-0.1, 0); s.lineTo(0.1, 0); s.lineTo(0.1, 0.12); s.absarc(0, 0.12, 0.1, 0, Math.PI, false); s.lineTo(-0.1, 0); 
  const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.46, bevelEnabled: false, curveSegments: 14 }), tin); shell.position.z = -0.23; shell.castShadow = true; body.add(shell);
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.2), plain(0x050505, 1)); inner.position.set(0, 0.11, 0.2305); body.add(inner);
  const door = grp(body, 0, 0.005, 0.232);       // hinged at the bottom, faces +z
  const dm = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false, curveSegments: 14 }), tin); dm.castShadow = true; door.add(dm);
  box(door, 0, 0.19, 0.02, 0.03, 0.03, 0.02, tin);
  const flag = grp(body, 0.105, 0.1, 0.1); box(flag, 0.006, 0.11, 0, 0.008, 0.22, 0.02, plain(0x8f2a1c, 0.6, 0.3)); box(flag, 0.006, 0.2, -0.04, 0.008, 0.07, 0.1, plain(0x8f2a1c, 0.6, 0.3));
  // bands, rivets, latch, hinge and number plate
  for (const z of [-0.2, 0, 0.2]) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.004, 4, 14, Math.PI), tin); band.position.set(0, 0.12, z); body.add(band); for (const sx of [-1, 1]) cyl(body, sx * 0.102, 0.06, z, 0.005, 0.005, 0.004, mats.iron, 6).rotation.z = Math.PI / 2; }
  const latch = box(door, 0, 0.215, 0.024, 0.022, 0.05, 0.01, mats.iron, { cast: false }); box(body, 0, 0.228, 0.22, 0.03, 0.012, 0.03, mats.iron, { cast: false });
  const hinge = cyl(body, 0, 0.004, 0.236, 0.007, 0.007, 0.2, mats.iron, 6); hinge.rotation.z = Math.PI / 2;
  box(body, -0.103, 0.09, -0.02, 0.004, 0.06, 0.13, plain(0x2a2620, 0.8), { cast: false }); cyl(flag, 0.008, 0.0, 0, 0.009, 0.009, 0.012, mats.iron, 8).rotation.z = Math.PI / 2;
  // weathered post: chamfered cap, diagonal brace, stones heaped at the foot
  box(g, 0, 1.085, 0, 0.13, 0.03, 0.13, mats.beam, { tile: 0.6 }); const brace = box(g, 0, 0.93, 0.13, 0.05, 0.36, 0.05, mats.beam, { tile: 0.6, rot: true }); brace.rotation.x = -0.75;
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; sph(g, Math.cos(a) * 0.13, 0.03, Math.sin(a) * 0.13, 0.06 + (i % 3) * 0.015, M('rock', { color: 0xa9ab9e }), 1.2, 0.7, 1, 8); }
  g.userData.door = door; g.userData.flag = flag;
  return g;
}

/** Soft additive glow sprite (lantern halo, eyes). */
export function glowSprite(color, size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  s.scale.setScalar(size); s.userData.noAO = true; return s;
}
