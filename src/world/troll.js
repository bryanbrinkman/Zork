// The cave troll, sculpted as signed-distance fields (smooth-blended muscle masses) and meshed with marching cubes.
// Body, head, upper arms and forearms are separate meshes so the figure can still be posed and animated.
import * as THREE from 'three';
import { fbm3 } from '../engine/noise.js';
import { M, plain, mats, grp } from '../engine/mats.js';
import { meshSDF, smin, smax, sdEll, sdCaps, triplanar } from '../engine/sdf.js';
import { glowSprite } from './props.js';

const lumpy = (x, y, z, a = 0.022) => (fbm3(x * 5.5, y * 5.5, z * 5.5, 3, 5) - 0.5) * a * 2 + (fbm3(x * 17, y * 17, z * 17, 2, 9) - 0.5) * a * 0.5;

function bodyField(x, y, z) {
  const ax = Math.abs(x); let d = 1e9;
  d = sdEll(x, y, z, 0, 1.0, -0.02, 0.43, 0.3, 0.34);                                  // pelvis
  d = smin(d, sdEll(x, y, z, 0, 1.3, 0.1, 0.5, 0.42, 0.42), 0.16);                      // belly
  d = smin(d, sdEll(x, y, z, 0, 1.7, 0.16, 0.56, 0.4, 0.4), 0.16);                      // chest
  d = smin(d, sdEll(ax, y, z, 0.24, 1.78, 0.42, 0.24, 0.17, 0.12), 0.08);               // pectorals
  d = smin(d, sdEll(x, y, z, 0, 1.96, -0.04, 0.62, 0.26, 0.36), 0.14);                  // trapezius / hump
  d = smin(d, sdEll(x, y, z, 0, 1.6, -0.2, 0.44, 0.5, 0.2), 0.12);                      // back
  d = smin(d, sdCaps(x, y, z, 0, 1.5, -0.3, 0, 2.0, -0.2, 0.07), 0.1);                  // spine ridge
  d = smin(d, sdCaps(ax, y, z, 0.6, 1.9, 0.06, 0.66, 1.84, 0.06, 0.21), 0.1);           // shoulder caps
  d = smin(d, sdCaps(x, y, z, 0, 1.95, 0.14, 0, 2.08, 0.28, 0.17, 0.15), 0.1);          // neck
  d = smin(d, sdCaps(ax, y, z, 0.25, 0.98, 0, 0.31, 0.52, 0.1, 0.21, 0.16), 0.1);       // thigh
  d = smin(d, sdEll(ax, y, z, 0.31, 0.5, 0.15, 0.11, 0.1, 0.1), 0.06);                  // knee
  d = smin(d, sdCaps(ax, y, z, 0.31, 0.5, 0.1, 0.3, 0.13, 0.0, 0.15, 0.115), 0.08);     // shin
  d = smin(d, sdEll(ax, y, z, 0.3, 0.34, -0.06, 0.12, 0.17, 0.12), 0.06);               // calf
  d = smin(d, sdEll(ax, y, z, 0.31, 0.07, 0.13, 0.15, 0.085, 0.27), 0.07);              // foot
  for (let i = 0; i < 3; i++) d = smin(d, sdEll(ax, y, z, 0.22 + i * 0.09, 0.05, 0.38 - Math.abs(i - 1) * 0.03, 0.045, 0.05, 0.06), 0.03); // toes
  d = smax(d, -sdEll(x, y, z, 0, 1.2, 0.52, 0.05, 0.05, 0.05), 0.04);                   // navel
  return d + lumpy(x, y, z);
}
function headField(x, y, z) {
  const ax = Math.abs(x); let d = sdEll(x, y, z, 0, 0.13, 0.03, 0.25, 0.25, 0.28);     // cranium
  d = smin(d, sdEll(x, y, z, 0, -0.05, 0.13, 0.22, 0.15, 0.25), 0.08);                  // jaw
  d = smin(d, sdEll(x, y, z, 0, -0.13, 0.25, 0.14, 0.07, 0.1), 0.05);                   // chin
  d = smin(d, sdCaps(x, y, z, -0.14, 0.2, 0.25, 0.14, 0.2, 0.25, 0.075), 0.05);         // brow ridge
  d = smin(d, sdEll(ax, y, z, 0.16, 0.04, 0.22, 0.09, 0.08, 0.09), 0.05);               // cheekbones
  d = smin(d, sdEll(x, y, z, 0, 0.07, 0.31, 0.075, 0.1, 0.09), 0.04);                   // nose
  d = smin(d, sdEll(ax, y, z, 0.045, 0.03, 0.36, 0.035, 0.03, 0.035), 0.02);            // nostril flare
  d = smin(d, sdEll(ax, y, z, 0.28, 0.16, -0.03, 0.045, 0.15, 0.1), 0.04);              // ears
  d = smin(d, sdEll(ax, y, z, 0.31, 0.3, -0.07, 0.03, 0.07, 0.05), 0.04);               // ear tips
  d = smax(d, -sdEll(ax, y, z, 0.11, 0.135, 0.29, 0.055, 0.04, 0.06), 0.03);            // eye sockets
  d = smax(d, -sdCaps(x, y, z, -0.13, -0.045, 0.34, 0.13, -0.045, 0.34, 0.022), 0.03);  // mouth
  d = smax(d, -sdEll(ax, y, z, 0.28, 0.15, 0.04, 0.02, 0.09, 0.05), 0.03);              // inner ear
  return d + lumpy(x, y, z, 0.012);
}
function upperArmField(x, y, z) {
  let d = sdCaps(x, y, z, 0, 0, 0, 0, -0.62, 0, 0.17, 0.14);
  d = smin(d, sdEll(x, y, z, 0, -0.02, 0, 0.22, 0.2, 0.21), 0.08);                       // deltoid
  d = smin(d, sdEll(x, y, z, 0, -0.32, 0.07, 0.15, 0.22, 0.15), 0.06);                   // biceps
  d = smin(d, sdEll(x, y, z, 0, -0.36, -0.08, 0.14, 0.24, 0.13), 0.06);                  // triceps
  return d + lumpy(x, y, z, 0.016);
}
function forearmField(x, y, z) {
  let d = sdCaps(x, y, z, 0, 0, 0, 0, -0.58, 0, 0.14, 0.11);
  d = smin(d, sdEll(x, y, z, 0, 0, -0.02, 0.15, 0.13, 0.15), 0.05);                      // elbow
  d = smin(d, sdEll(x, y, z, 0, -0.2, 0.02, 0.165, 0.24, 0.16), 0.07);                   // forearm mass
  d = smin(d, sdEll(x, y, z, 0, -0.68, 0.03, 0.15, 0.13, 0.17), 0.06);                   // fist
  for (let i = 0; i < 4; i++) d = smin(d, sdEll(x, y, z, -0.1 + i * 0.067, -0.72, 0.17, 0.038, 0.06, 0.05), 0.025); // knuckles
  d = smin(d, sdCaps(x, y, z, 0.13, -0.62, 0.08, 0.1, -0.74, 0.17, 0.04), 0.03);         // thumb
  return d + lumpy(x, y, z, 0.014);
}
let geo = null;
function geometries() {
  if (geo) return geo; const cs = 0.03;
  geo = { body: meshSDF(bodyField, [-0.95, -0.05, -0.55], [0.95, 2.3, 0.7], cs), head: meshSDF(headField, [-0.42, -0.3, -0.36], [0.42, 0.48, 0.46], 0.02), upper: meshSDF(upperArmField, [-0.3, -0.85, -0.3], [0.3, 0.28, 0.3], cs), fore: meshSDF(forearmField, [-0.26, -0.9, -0.24], [0.26, 0.2, 0.3], 0.025) };
  return geo;
}

export function buildTroll() {
  const g = geometries();
  const skin = triplanar('hide', { space: 'object', scale: 1.5, macro: 0.4, bump: 1.6, color: 0x5e6450 }), tusk = plain(0x9d9478, 0.55), ironM = mats.iron, hide = M('cloth', { color: 0x1c140e });
  const root = new THREE.Group(), body = grp(root, 0, 0, 0), eyes = [], smoke = []; root.rotation.order = 'YXZ';
  const sfx = () => window.__gue?.game?.audio;
  const part = (parent, geom, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geom, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  // torso group pivots at the hips so the whole upper body can hunch, breathe and flinch
  const torso = grp(body, 0, 1.0, 0); part(torso, g.body, skin, 0, -1.0, 0);
  // ragged hide kilt, belt, and a string of teeth
  const kg = new THREE.CylinderGeometry(0.47, 0.6, 0.56, 22, 3, true), kp = kg.attributes.position; for (let i = 0; i < kp.count; i++) if (kp.getY(i) < -0.2) kp.setY(i, kp.getY(i) - Math.abs(Math.sin(i * 1.7)) * 0.14);
  kg.computeVertexNormals(); const kilt = part(torso, kg, hide, 0, -0.1, 0.02); kilt.material.side = THREE.DoubleSide; kilt.scale.z = 0.86;
  const belt = part(torso, new THREE.TorusGeometry(0.49, 0.04, 6, 26), plain(0x1c1510, 0.8), 0, 0.17, 0.03); belt.rotation.x = Math.PI / 2; belt.scale.y = 0.86; part(torso, new THREE.BoxGeometry(0.13, 0.13, 0.03), ironM, 0, 0.17, 0.455);
  for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.2, t = part(torso, new THREE.ConeGeometry(0.014, 0.06, 5), tusk, Math.sin(a) * 0.36, 0.78 - Math.cos(a) * 0.1, 0.5 + Math.cos(a) * 0.06); t.rotation.x = Math.PI; }
  // head on its own pivot
  const head = grp(torso, 0, 1.08, 0.28); part(head, g.head, skin);
  for (const s of [-1, 1]) {
    const tk = part(head, new THREE.ConeGeometry(0.03, 0.15, 8), tusk, s * 0.1, -0.02, 0.33); tk.rotation.x = -0.2; tk.rotation.z = s * -0.12;
    for (let i = 0; i < 2; i++) part(head, new THREE.ConeGeometry(0.012, 0.035, 5), tusk, s * (0.03 + i * 0.035), -0.07, 0.345).rotation.x = Math.PI;
    const eye = part(head, new THREE.SphereGeometry(0.026, 12, 9), new THREE.MeshStandardMaterial({ color: 0x1a0d00, emissive: 0xffa028, emissiveIntensity: 2.2 }), s * 0.11, 0.135, 0.262); eye.castShadow = false; eyes.push(eye.material, null);
    const gl = glowSprite(0xff9a30, 0.17); gl.position.set(s * 0.11, 0.135, 0.29); gl.material.opacity = 0.45; head.add(gl); eyes[eyes.length - 1] = gl.material;
    const ring = part(head, new THREE.TorusGeometry(0.03, 0.006, 5, 12), mats.brass, s * 0.31, 0.06, -0.03); ring.rotation.y = Math.PI / 2;
  }
  const arm = (s) => {
    const sh = grp(torso, s * 0.68, 0.9, 0.06); sh.rotation.z = s * 0.12; const ua = part(sh, g.upper, skin); ua.scale.x = s;
    const el = grp(sh, 0, -0.64, 0); el.rotation.x = -0.5; const fa = part(el, g.fore, skin); fa.scale.x = s;
    const br = part(el, new THREE.CylinderGeometry(0.135, 0.125, 0.16, 14, 1, true), ironM, 0, -0.46, 0.01); br.material.side = THREE.DoubleSide; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; part(el, new THREE.ConeGeometry(0.014, 0.04, 5), ironM, Math.cos(a) * 0.14, -0.46, 0.01 + Math.sin(a) * 0.14).rotation.set(Math.sin(a) * 1.57, 0, -Math.cos(a) * 1.57); }
    return { sh, el };
  };
  const L = arm(-1), Rr = arm(1);
  // two-headed axe, grip wrapped in hide, edges nicked
  const axe = grp(Rr.el, 0, -0.68, 0.06); axe.rotation.x = Math.PI / 2 - 0.15;
  part(axe, new THREE.CylinderGeometry(0.03, 0.038, 1.75, 10), mats.beam, 0, 0.36, 0); part(axe, new THREE.CylinderGeometry(0.041, 0.041, 0.36, 10), hide, 0, 0, 0); part(axe, new THREE.SphereGeometry(0.05, 10, 8), ironM, 0, -0.52, 0);
  const bs = new THREE.Shape(); bs.moveTo(0.03, -0.1); bs.quadraticCurveTo(0.2, -0.17, 0.36, -0.31); bs.lineTo(0.4, -0.2); bs.lineTo(0.385, -0.16); bs.quadraticCurveTo(0.44, 0, 0.39, 0.14); bs.lineTo(0.405, 0.19); bs.lineTo(0.36, 0.31); bs.quadraticCurveTo(0.2, 0.17, 0.03, 0.1); bs.closePath();
  const bg = new THREE.ExtrudeGeometry(bs, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.013, bevelSize: 0.024, bevelSegments: 2 }), steel = M('metal', { color: 0x70757a, metal: 0.9, rough: 0.85 });
  for (const s of [-1, 1]) { const b = part(axe, bg, steel, 0, 1.06, -0.014); b.scale.x = s; } part(axe, new THREE.BoxGeometry(0.1, 0.26, 0.07), ironM, 0, 1.06, 0); part(axe, new THREE.ConeGeometry(0.03, 0.14, 6), ironM, 0, 1.3, 0);
  const t = {
    root, dying: false, swing: 0, hurt: 0, _die: 0, _yaw: 0, walk: 0, _mood: 0,
    startSwing(windup = 0.33) { if (t.swing <= 0) { t.swing = 1; t.wind = 0.45 / windup; } },
    flinch() { t.hurt = 1; },
    stagger(sec) { t.stag = sec; t.hurt = 1; },
    die() {
      t.dying = true; t._die = 0; t._stage = 0; t._axeV = 0; t._fx = root.position.x; t._fz = root.position.z;
      // dark vapour the body comes apart into
      const scene = root.parent; if (scene && !smoke.length) for (let i = 0; i < 30; i++) { const sp = glowSprite(0x000000, 1); sp.material.blending = THREE.NormalBlending; sp.material.color.set(0x0c0a0a); sp.material.opacity = 0; sp.visible = false; scene.add(sp); smoke.push({ sp, t: -1, v: new THREE.Vector3() }); }
      sfx()?.growl(0.5);
    },
    update(dt, time, player, alive, mood = '') {
      if (!root.visible && !t.smoking) return; if (!root.visible) { for (const m of smoke) { if (m.t < 0) continue; m.t += dt; const k = m.t / m.life; if (k >= 1) { m.t = -1; m.sp.visible = false; continue; } m.sp.position.addScaledVector(m.v, dt); m.sp.scale.setScalar(m.size * (0.5 + k * 1.4)); m.sp.material.opacity = 0.6 * (1 - k); } t.smoking = smoke.some((m) => m.t >= 0); return; }
      const dx = player.pos.x - root.position.x, dz = player.pos.z - root.position.z;
      t._mood += ((mood === 'eat' ? 1 : mood === 'wary' ? -0.5 : 0) - t._mood) * Math.min(1, dt * 3); const wk = Math.min(1, t.walk * 2);
      body.position.y = -Math.max(0, t._mood) * 0.32 + Math.abs(Math.sin(time * 4.2)) * 0.035 * wk; body.rotation.z = Math.sin(time * 4.2) * 0.04 * wk;
      if (!t.dying) { const want = Math.atan2(dx, dz) + Math.max(0, t._mood) * 1.9; let d = want - t._yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); t._yaw += d * Math.min(1, dt * 2.5); root.rotation.y = t._yaw; }
      const br = Math.sin(time * 1.4); torso.scale.set(1 + br * 0.01, 1 + br * 0.014, 1 + br * 0.022); torso.rotation.x = 0.16 + Math.sin(time * 0.7) * 0.03 - t.hurt * 0.25 + t._mood * 0.45; torso.rotation.z = Math.sin(time * 0.5) * 0.035;
      head.rotation.y = Math.sin(time * 0.9) * 0.16; head.rotation.x = 0.1 + Math.sin(time * 1.1) * 0.05; head.rotation.z = Math.sin(time * 0.6) * 0.05;
      L.sh.rotation.x = Math.sin(time * 0.7 + 1) * 0.08 + Math.sin(time * 4.2) * 0.2 * wk; L.el.rotation.x = -0.45 + Math.sin(time * 0.8) * 0.06;
      t.swing = Math.max(0, t.swing - dt * (t.swing > 0.55 ? (t.wind || 1.35) : 2.4)); t.stag = Math.max(0, (t.stag || 0) - dt); t.hurt = t.stag > 0 ? Math.max(t.hurt, 0.75) : Math.max(0, t.hurt - dt * 2.2);
      const s = t.swing, up = s > 0.55 ? (1 - s) / 0.45 : 0, down = s <= 0.55 && s > 0 ? 1 - s / 0.55 : 0;
      const raise = s > 0.55 ? up : s > 0 ? 1 - Math.min(1, down * 3.2) : 0;
      Rr.sh.rotation.x = -raise * 2.5 + down * 0.5 * (s > 0 ? 1 : 0) + Math.sin(time * 0.75) * 0.05; Rr.el.rotation.x = -0.5 - raise * 0.6;
      if (t.dying) {
        t._die += dt; const T = t._die, ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
        // 1. reel: thrown back on its heels, arms flung wide, the axe leaves its hand
        const reel = ease(T / 0.45), back = Math.sin(t._yaw), backz = Math.cos(t._yaw);
        root.position.x = t._fx - back * 0.35 * reel; root.position.z = t._fz - backz * 0.35 * reel;
        torso.rotation.x = 0.16 - 0.55 * reel; head.rotation.x = -0.5 * reel; head.rotation.y = 0;
        L.sh.rotation.z = -0.12 - 1.1 * reel; Rr.sh.rotation.z = 0.12 + 1.1 * reel; L.sh.rotation.x = Rr.sh.rotation.x = -0.5 * reel; L.el.rotation.x = Rr.el.rotation.x = -0.25;
        if (t._stage === 0 && T > 0.28) { t._stage = 1; root.parent.attach(axe); t._axeSpin = 5; }
        if (t._stage >= 1 && axe.parent !== Rr.el) { const floor = t._floor ?? (t._floor = root.position.y); if (axe.position.y > floor + 0.09 || t._axeV > 0) { t._axeV -= 9.8 * dt; axe.position.y += t._axeV * dt; axe.rotation.z += t._axeSpin * dt; axe.rotation.x += 2 * dt; if (axe.position.y <= floor + 0.09) { axe.position.y = floor + 0.09; axe.rotation.set(Math.PI / 2, 0, axe.rotation.z); if (!t._clanged) { t._clanged = true; sfx()?.clang(); } t._axeV = 0; } } }
        // 2. topple: goes over backward like a felled tree, slow at first, then all at once
        const fall = Math.min(1, Math.max(0, (T - 0.5) / 0.85)), tip = fall * fall * fall;
        root.rotation.x = -tip * 1.5 + (T > 1.35 && T < 1.75 ? Math.sin((T - 1.35) / 0.4 * Math.PI) * 0.07 : 0);
        if (t._stage === 1 && T > 1.35) { t._stage = 2; player.shake = 1; sfx()?.hit(); sfx()?.growl(0.22);
          for (let i = 0; i < 10; i++) { const m = smoke[i]; if (!m) break; const a = i / 10 * 6.283; m.t = 0; m.life = 1.4; m.size = 0.7; m.ember = false; m.sp.material.blending = THREE.NormalBlending; m.sp.material.color.set(0x6a5e4e); m.sp.position.set(root.position.x - back * 1.1 + Math.cos(a) * 0.5, (t._floor ?? 0) + 0.15, root.position.z - backz * 1.1 + Math.sin(a) * 0.5); m.v.set(Math.cos(a) * 1.3, 0.35, Math.sin(a) * 1.3); m.sp.visible = true; } }
        // 3. unmaking: the eyes gutter out and the body sinks into black vapour
        const fade = ease((T - 2.0) / 1.9);
        for (let i = 0; i < eyes.length; i += 2) { eyes[i].emissiveIntensity = 2.2 * (1 - ease((T - 1.5) / 0.8)) * (T > 1.5 ? 0.6 + 0.4 * Math.sin(T * 40) : 1); if (eyes[i + 1]) eyes[i + 1].opacity = 0.45 * (1 - ease((T - 1.5) / 0.8)); }
        if (T > 2.0) { root.scale.set(1 - fade * 0.25, 1 - fade * 0.25, Math.max(0.03, 1 - fade * 0.97)); skin.color.setRGB(0.37 * (1 - fade), 0.39 * (1 - fade), 0.31 * (1 - fade)); axe.position.y -= dt * 0.06; axe.scale.setScalar(Math.max(0.01, 1 - ease((T - 3.0) / 0.9)));
          t._puff = (t._puff || 0) - dt; if (t._puff <= 0 && fade < 0.95) { t._puff = 0.07; const m = smoke.find((q) => q.t < 0); if (m) { const along = Math.random() * 2.1; const ember = (t._n = (t._n || 0) + 1) % 3 === 0; m.t = 0; m.life = ember ? 1.1 + Math.random() * 0.6 : 1.6 + Math.random(); m.size = ember ? 0.07 + Math.random() * 0.05 : 0.9 + Math.random() * 0.8; m.sp.material.blending = ember ? THREE.AdditiveBlending : THREE.NormalBlending; m.sp.material.color.set(ember ? 0xff7a20 : 0x231f26); m.ember = ember; m.sp.position.set(root.position.x - back * along + (Math.random() - 0.5) * 0.9, (t._floor ?? 0) + 0.2 + Math.random() * 0.3, root.position.z - backz * along + (Math.random() - 0.5) * 0.9); m.v.set((Math.random() - 0.5) * 0.3, (m.ember ? 1.2 : 0.5) + Math.random() * 0.5, (Math.random() - 0.5) * 0.3); m.sp.visible = true; } } }
        if (T > 4.3) { root.visible = false; axe.visible = false; t.dying = false; }
      }
      let live = false; for (const m of smoke) { if (m.t < 0) continue; m.t += dt; const k = m.t / m.life; if (k >= 1) { m.t = -1; m.sp.visible = false; continue; } live = true; m.sp.position.addScaledVector(m.v, dt); m.v.multiplyScalar(1 - dt * 1.2); m.sp.scale.setScalar(m.ember ? m.size : m.size * (0.5 + k * 1.4)); m.sp.material.opacity = (m.ember ? 1 : 0.6) * Math.sin(Math.min(1, k * 4) * Math.PI / 2) * (1 - k); }
      t.smoking = live;
    },
  };
  return t;
}
