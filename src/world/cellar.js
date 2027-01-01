// Dressing for the cellar: the underside of the house above, and what a household keeps below stairs.
import * as THREE from 'three';
import { mats, plain, box, cyl, sph, grp, plane, M } from '../engine/mats.js';
import { shaftTex } from '../engine/textures.js';
import { rng } from '../engine/noise.js';
import { cobwebTex, lumpBox } from './dressing.js';
import { glowSprite, purse } from './props.js';

export function dressCellar(scene, { solid, circles, floorY }) {
  const R = rng(1881), bm = mats.beam, fy = (x, z) => floorY(x, z);
  // --- the house floor seen from below: joists and boards, open over the stairwell ---
  const deck = M('floorPlanks', { color: 0x6e6254 }), JY = 2.86;
  box(scene, 1.0, JY + 0.15, 0, 7.4, 0.05, 6.9, deck, { cast: false }); box(scene, -3.6, JY + 0.15, 2.45, 1.9, 0.05, 2.0, deck, { cast: false }); box(scene, -3.6, JY + 0.15, -2.85, 1.9, 0.05, 1.2, deck, { cast: false });
  for (let x = -2.55; x <= 4.4; x += 0.82) box(scene, x, JY, 0, 0.07, 0.24, 6.9, bm, { tile: 0.8, rot: true });
  for (const z of [-1.9, 1.5]) for (let x = -2.14; x < 4.4; x += 0.82) if (R() < 0.6) box(scene, x, JY + 0.02, z + R.range(-0.2, 0.2), 0.75, 0.16, 0.04, bm, { tile: 0.8, cast: false }); // blocking
  for (const x of [-4.4, -2.75]) box(scene, x, JY, 2.45, 0.07, 0.24, 2.0, bm, { tile: 0.8, rot: true });
  // daylight falling down the open hatch, with dust
  const day = new THREE.SpotLight(0xcfd8e0, 22, 9, 0.42, 1, 1.4); day.position.set(-3.55, 6.2, -0.4); day.target.position.set(-3.4, 0, 0.6); scene.add(day, day.target);
  const hatch = plane(scene, -3.55, 5.9, -0.5, 1.0, 1.0, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.7, 1.8), fog: false }), { rx: Math.PI / 2 }); hatch.userData.noAO = true;
  const sm = new THREE.MeshBasicMaterial({ map: shaftTex(), color: new THREE.Color(0.55, 0.62, 0.7), transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (const ry of [0.2, 1.3, 2.4]) { const s = plane(scene, -3.5, 3.1, 0.1, 1.1, 5.6, sm, { ry }); s.rotation.x = 0.1; s.userData.noAO = true; s.renderOrder = 5; }
  const mn = 90, mp = new Float32Array(mn * 3); for (let i = 0; i < mn; i++) { mp[i * 3] = -3.5 + R.range(-0.5, 0.5); mp[i * 3 + 1] = R.range(0.3, 5.5); mp[i * 3 + 2] = 0.1 + R.range(-0.9, 0.9); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ color: 0xdfe8f0, size: 0.014, map: glowSprite(0xffffff, 1).material.map, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(motes);
  // --- wine rack (south wall) ---
  const rk = grp(scene, -0.8, fy(-0.8, 3.0), 3.02), glassM = plain(0x1c2a1c, 0.12, 0, { envMapIntensity: 40 }), cork = plain(0x8a6a48, 0.9);
  for (let i = 0; i <= 6; i++) box(rk, -1.05 + i * 0.35, 0.8, 0, 0.03, 1.6, 0.34, bm, { rot: true, tile: 0.8 }); for (let j = 0; j <= 5; j++) box(rk, 0, 0.05 + j * 0.31, 0, 2.13, 0.03, 0.34, bm, { tile: 0.8 });
  const bg = new THREE.CylinderGeometry(0.04, 0.04, 0.24, 10); bg.rotateX(Math.PI / 2); const spots = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { const n = R() < 0.25 ? 0 : R.int(1, 3); for (let k = 0; k < n; k++) spots.push([-0.875 + i * 0.35 + (k - (n - 1) / 2) * 0.09, 0.11 + j * 0.31 + (k % 2) * 0.07, R.range(-0.02, 0.02)]); }
  const bi = new THREE.InstancedMesh(bg, glassM, spots.length), ci = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 6).rotateX(Math.PI / 2), glassM, spots.length), o = new THREE.Object3D();
  spots.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.updateMatrix(); bi.setMatrixAt(i, o.matrix); o.position.set(x, y, z - 0.16); o.updateMatrix(); ci.setMatrixAt(i, o.matrix); }); bi.castShadow = true; rk.add(bi, ci);
  solid(-0.8, 3.02, 2.2, 0.44);
  // --- workbench with tools (east wall, north end) ---
  const wbx = 3.85, wbz = -2.35, wb = grp(scene, wbx, fy(wbx, wbz), wbz), steel = mats.steel, iron = mats.iron;
  box(wb, 0, 0.84, 0, 0.62, 0.07, 1.4, bm, { rot: true, tile: 0.8 }); for (const a of [-1, 1]) for (const b of [-1, 1]) box(wb, a * 0.25, 0.4, b * 0.62, 0.08, 0.8, 0.08, bm, { rot: true, tile: 0.8 }); box(wb, 0, 0.25, 0, 0.5, 0.03, 1.24, bm, { tile: 0.8 });
  const vise = grp(wb, -0.2, 0.875, 0.5); box(vise, 0, 0.06, 0, 0.1, 0.12, 0.16, iron); box(vise, -0.09, 0.06, 0, 0.03, 0.12, 0.16, iron); cyl(vise, -0.16, 0.05, 0, 0.008, 0.008, 0.18, steel, 6).rotation.x = Math.PI / 2;
  const ham = grp(wb, 0.05, 0.89, -0.1); ham.rotation.y = 0.6; cyl(ham, 0, 0, 0, 0.014, 0.016, 0.3, mats.paleWood, 8).rotation.z = Math.PI / 2; box(ham, 0.15, 0, 0, 0.04, 0.04, 0.11, iron);
  const saw = grp(wb, 0.08, 0.882, -0.42); saw.rotation.y = -0.3; box(saw, 0, 0, 0, 0.5, 0.003, 0.1, steel); box(saw, -0.3, 0.005, 0, 0.12, 0.02, 0.11, mats.paleWood);
  cyl(wb, -0.15, 0.93, -0.5, 0.045, 0.05, 0.1, M('metal', { color: 0x6a3a2a, metal: 0.6, rough: 1 }), 12); for (let i = 0; i < 5; i++) cyl(wb, 0.12 + R.range(-0.08, 0.08), 0.29 + 0.05, -0.4 + i * 0.2, 0.05, 0.05, 0.1, plain(R.pick([0x444a48, 0x5a3a22, 0x35503a]), 0.25), 10);
  for (let i = 0; i < 12; i++) { const n = cyl(wb, R.range(-0.2, 0.2), 0.878, R.range(0.05, 0.3), 0.003, 0.003, 0.05, steel, 4); n.rotation.set(Math.PI / 2, 0, R() * 6); n.castShadow = false; }
  solid(wbx, wbz, 0.7, 1.5);
  // --- crates, sacks, trunk, demijohns ---
  const crate = (x, y, z, s, ry) => { const c = grp(scene, x, y, z); c.rotation.y = ry; box(c, 0, s / 2, 0, s, s, s, mats.boards, { tile: 0.5 }); for (const a of [-1, 1]) { box(c, 0, s / 2 + a * (s / 2 - 0.04), s / 2 + 0.012, s + 0.02, 0.07, 0.02, mats.boards, { tile: 0.5, cast: false }); box(c, a * (s / 2 - 0.04), s / 2, s / 2 + 0.012, 0.07, s, 0.02, mats.boards, { tile: 0.5, rot: true, cast: false }); } };
  crate(3.85, fy(3.85, 2.3), 2.3, 0.62, 0.1); crate(3.9, fy(3.9, 2.3) + 0.62, 2.28, 0.5, 0.5); crate(3.75, fy(3.75, 1.6), 1.6, 0.5, -0.2); solid(3.85, 2.0, 0.8, 1.4);
  const sackM = M('cloth', { color: 0x8a7654 }); for (const [x, z, ry, tilt] of [[3.1, 3.0, 0.3, 0], [3.45, 2.95, 1.2, 0.5], [2.75, 3.05, 2, 0.2]]) { const s = new THREE.Mesh(lumpBox(0.5, 0.3, 0.7, x * 7, 0.03, 0.5), sackM); s.position.set(x, fy(x, z) + 0.17 + tilt * 0.3, z); s.rotation.set(tilt * 0.5, ry, 0); s.castShadow = s.receiveShadow = true; scene.add(s); } circles.push([3.15, 3.0, 0.5]);
  const tr = grp(scene, -2.45, fy(-2.45, -1.75), -1.75); tr.rotation.y = 1.45; box(tr, 0, 0.2, 0, 0.9, 0.4, 0.5, M('darkWood', { color: 0x8a7a66 })); const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.9, 14, 1, false, 0, Math.PI), M('darkWood', { color: 0x8a7a66 })); lid.rotation.z = Math.PI / 2; lid.rotation.y = Math.PI / 2; lid.castShadow = true; const lidG = grp(tr, 0, 0.4, -0.25); lid.position.set(0, 0, 0.25); lidG.add(lid);
  box(tr, 0, 0.3, 0, 0.84, 0.03, 0.44, M('cloth', { color: 0x5a5448 }), { cast: false }); const loot = purse(); loot.position.set(0.1, 0.315, 0.02); tr.add(loot);
  for (const x of [-0.3, 0.3]) { const st = new THREE.Mesh(new THREE.TorusGeometry(0.256, 0.012, 4, 16, Math.PI), mats.iron); st.rotation.y = Math.PI / 2; st.position.set(x, 0, 0.25); lidG.add(st); box(tr, x, 0.2, 0.255, 0.04, 0.4, 0.012, mats.iron, { cast: false }); } box(tr, 0, 0.36, 0.262, 0.07, 0.09, 0.02, mats.brass, { cast: false }); circles.push([-2.45, -1.75, 0.5]);
  const dj = plain(0x2a4032, 0.08, 0, { transparent: true, opacity: 0.6, envMapIntensity: 40 }); for (const [x, z] of [[4.05, 1.0], [4.2, 0.45]]) { const d = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.16, 0.02], [0.2, 0.16], [0.17, 0.32], [0.05, 0.42], [0.04, 0.52], [0.05, 0.53]].map(([r, y]) => new THREE.Vector2(r, y)), 18), dj); d.position.set(x, fy(x, z), z); scene.add(d); const wk = cyl(scene, x, fy(x, z) + 0.13, z, 0.215, 0.2, 0.26, M('cloth', { color: 0x9a8458 }), 16, { open: true }); circles.push([x, z, 0.24]); }
  // --- hanging from the joists: onions, hooks and chain, a dead lamp ---
  const onion = plain(0x5e3c20, 0.8); for (const [x, z] of [[1.2, -1.4], [1.45, -1.25]]) { cyl(scene, x, JY - 0.42, z, 0.006, 0.006, 0.6, plain(0x8a7a58, 1), 4).castShadow = false; for (let i = 0; i < 6; i++) sph(scene, x + Math.cos(i * 2.3) * 0.045, JY - 0.3 - i * 0.07, z + Math.sin(i * 2.3) * 0.045, 0.045, onion, 1, 1.1, 1, 10); }
  for (const [x, z, L] of [[0.3, 1.2, 0.55], [-1.2, 0.2, 0.35], [2.2, 0.4, 0.75]]) { for (let i = 0; i < L / 0.06; i++) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.005, 4, 8), mats.iron); l.position.set(x, JY - 0.14 - i * 0.06, z); l.rotation.y = i % 2 ? 0 : Math.PI / 2; scene.add(l); } const hk = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 5, 12, Math.PI * 1.3), mats.iron); hk.position.set(x, JY - 0.2 - L, z); hk.rotation.z = Math.PI; hk.castShadow = true; scene.add(hk); }
  const web = new THREE.MeshStandardMaterial({ map: cobwebTex(), transparent: true, opacity: 0.5, roughness: 1, side: THREE.DoubleSide, depthWrite: false });
  for (const [x, z, ry] of [[2.87, -2.3, 0], [2.97, 2.4, Math.PI], [-2.5, 2.9, 0.8], [0.9, 0.2, 0.3], [-0.74, -1.0, 2], [3.4, -0.5, 1.2]]) { const p = plane(scene, x + Math.cos(ry) * 0.35, JY - 0.47, z - Math.sin(ry) * 0.35, 0.7, 0.7, web, { ry }); p.rotation.x = Math.PI; p.userData.noAO = true; p.renderOrder = 4; }
  // slow drips into the puddle
  const drop = sph(scene, 2.2, 2.6, 1.2, 0.012, plain(0x9fb0b8, 0.05, 0, { transparent: true, opacity: 0.7 }), 1, 1.6, 1, 6); drop.castShadow = false;
  let lidA = 0, lidT = 0;
  return { refresh() { lidT = 0; loot.visible = false; }, snap() { lidA = lidT; },
    update(dt, t) { lidA += (lidT - lidA) * Math.min(1, dt * 4); lidG.rotation.x = -lidA * 1.35; const ph = (t * 0.45) % 1; drop.position.y = JY - 0.15 - ph * ph * (JY - 0.2); drop.visible = ph < 0.92; motes.rotation.y = Math.sin(t * 0.08) * 0.3; motes.position.y = Math.sin(t * 0.15) * 0.1; } };
}
