// Small signs of life in the clearing: a crow on the ridge, birds that scatter from the path, leaves coming down.
import * as THREE from 'three';
import { plain, sph, box, grp } from '../engine/mats.js';
import { rng } from '../engine/noise.js';

// A single leaf: a pointed oval blade, widest below the middle, creased along the midrib and curled a little
// along its length, with a short stalk. Vertex colours darken the midrib and the stalk.
function leafGeo(len = 0.15, wid = 0.078) {
  const pos = [], col = [], idx = [], S = 7, v = (x, y, z, c) => { pos.push(x, y, z); col.push(c, c, c); return pos.length / 3 - 1; };
  for (let i = 0; i <= S; i++) { const t = i / S, w = wid * 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.85) * (1 + 0.1 * Math.sin(t * 19)), y = (t - 0.42) * len, curl = 0.02 * Math.sin(t * Math.PI) - 0.012 * t * t;
    v(-w, y, curl + w * 0.42, 1); v(0, y, curl, 0.62); v(w, y, curl + w * 0.42, 1); }
  for (let i = 0; i < S; i++) { const a = i * 3, b = a + 3; idx.push(a, a + 1, b + 1, a, b + 1, b, a + 1, a + 2, b + 2, a + 1, b + 2, b + 1); }
  const y0 = -0.42 * len, s0 = v(-0.004, y0, 0, 0.5), s1 = v(0.004, y0, 0, 0.5), s2 = v(0.001, y0 - len * 0.3, 0.012, 0.4); idx.push(s0, s2, s1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

function bird(col, s = 1, crow = false) {
  const g = new THREE.Group(), m = plain(col, crow ? 0.45 : 0.75), dark = plain(0x15130f, 0.5), wingM = plain(col, crow ? 0.4 : 0.7, 0, { side: THREE.DoubleSide });
  // body turned on a lathe: full breast tapering to the rump, carried at a forward tilt
  const body = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.03, 0.01], [0.062, 0.06], [0.07, 0.12], [0.058, 0.19], [0.03, 0.245], [0, 0.26]].map(([r, y]) => new THREE.Vector2(r, y)), 12), m);
  body.rotation.x = Math.PI / 2 - 0.35; body.position.set(0, 0.13, -0.13); body.castShadow = true; g.add(body);
  sph(g, 0, 0.19, 0.1, 0.043, m, 1, 1, 1.1, 10);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(crow ? 0.017 : 0.012, crow ? 0.085 : 0.05, 6), dark); beak.rotation.x = Math.PI / 2 + 0.1; beak.position.set(0, 0.183, crow ? 0.175 : 0.155); g.add(beak);
  for (const sd of [-1, 1]) { sph(g, sd * 0.03, 0.2, 0.125, 0.008, plain(0x050505, 0.1), 1, 1, 1, 6); const leg = box(g, sd * 0.025, 0.045, -0.01, 0.006, 0.09, 0.006, dark, { cast: false }); for (const tz of [-0.6, 0, 0.6]) { const toe = box(g, sd * 0.025 + Math.sin(tz) * 0.014, 0.004, 0.006 + Math.cos(tz) * 0.014, 0.004, 0.004, 0.035, dark, { cast: false }); toe.rotation.y = tz; } }
  // tail fan and two-part wings (inner panel pivots at the shoulder, outer panel trails it)
  const fan = new THREE.Shape(); fan.moveTo(-0.02, 0); fan.lineTo(-0.055, -0.16); fan.quadraticCurveTo(0, -0.19, 0.055, -0.16); fan.lineTo(0.02, 0); const tail = new THREE.Mesh(new THREE.ShapeGeometry(fan), wingM); tail.rotation.x = -Math.PI / 2 + 0.2; tail.position.set(0, 0.105, -0.11); tail.castShadow = true; g.add(tail);
  const ws = new THREE.Shape(); ws.moveTo(0, 0.06); ws.quadraticCurveTo(0.12, 0.085, 0.17, 0.05); ws.lineTo(0.165, 0.0); ws.lineTo(0.15, -0.045); ws.lineTo(0.11, -0.075); ws.lineTo(0.05, -0.085); ws.lineTo(0, -0.06); const wg = new THREE.ShapeGeometry(ws); wg.rotateX(-Math.PI / 2);
  const ts = new THREE.Shape(); ts.moveTo(0, 0.05); ts.quadraticCurveTo(0.1, 0.06, 0.2, 0.01); ts.lineTo(0.17, -0.02); ts.lineTo(0.19, -0.04); ts.lineTo(0.14, -0.05); ts.lineTo(0.15, -0.07); ts.lineTo(0, -0.075); const tg = new THREE.ShapeGeometry(ts); tg.rotateX(-Math.PI / 2);
  const wings = [-1, 1].map((sd) => { const w = grp(g, sd * 0.05, 0.165, -0.02); w.scale.x = sd; const inner = new THREE.Mesh(wg, wingM); inner.castShadow = true; w.add(inner); const tip = grp(w, 0.165, 0, 0); const outer = new THREE.Mesh(tg, wingM); outer.castShadow = true; tip.add(outer); w.userData.tip = tip; w.userData.sd = sd; w.rotation.z = sd * -1.35; return w; });
  g.scale.setScalar(s); g.userData.wings = wings; return g;
}
// a = wing angle: 1.35 is folded against the body; while flying the tip lags the stroke
const flap = (b, a) => { b.userData.wings.forEach((w) => { const folded = a > 1.3; w.rotation.z = w.userData.sd * -a; w.userData.tip.rotation.z = folded ? -2.6 : -a * 0.6; w.rotation.y = folded ? w.userData.sd * -1.2 : 0; }); };

export function buildLife(scene, groundY, gfx) {
  const R = rng(77), audio = () => window.__gue?.game?.audio;
  // crow on the roof ridge
  const crow = bird(0x0d0d10, 1.55, true); crow.position.set(-2.6, 7.07, 0.02); crow.rotation.y = -Math.PI / 2; scene.add(crow); let cawT = 12;
  // a few small birds feeding on the path
  const home = [[-12.6, -3.6], [-12.1, -4.3], [-13.2, -4.4], [-11.6, -3.3], [-12.9, -5.0]];
  const flock = home.map(([x, z], i) => { const b = bird(0x5a4a38, 0.62); b.position.set(x, groundY(x, z), z); b.rotation.y = R() * 6.283; scene.add(b); return { b, x, z, state: 0, t: R() * 5, dir: new THREE.Vector3(R.range(-1, -0.3), 0, R.range(-1, 1)).normalize(), ph: i }; });
  // falling leaves around the player
  const N = gfx.qName === 'low' ? 26 : 60, lg = leafGeo(), lm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide, vertexColors: true });
  const leaves = new THREE.InstancedMesh(lg, lm, N), o = new THREE.Object3D(), L = []; leaves.frustumCulled = false; leaves.userData.noAO = true; leaves.castShadow = false;
  for (let i = 0; i < N; i++) L.push({ x: R.range(-16, 16), y: R.range(0, 12), z: R.range(-16, 16), ph: R() * 6.283, v: R.range(0.45, 0.9), c: new THREE.Color().setHSL(R() < 0.25 ? R.range(0.17, 0.24) : R.range(0.04, 0.13), R.range(0.55, 0.8), R.range(0.3, 0.5)), s: R.range(0.8, 1.5) });
  L.forEach((l, i) => leaves.setColorAt(i, l.c)); scene.add(leaves);
  return {
    update(dt, t, player) {
      const p = player.pos;
      crow.rotation.y = -Math.PI / 2 + Math.sin(t * 0.4) * 0.5 + (Math.sin(t * 2.3) > 0.96 ? 0.4 : 0); crow.rotation.x = Math.sin(t * 1.7) > 0.9 ? 0.25 : 0; flap(crow, 1.35);
      cawT -= dt; if (cawT < 0) { cawT = 22 + Math.random() * 30; if (Math.hypot(p.x + 2.6, p.z) < 34) audio()?.caw(); }
      for (const f of flock) {
        const d = Math.hypot(p.x - f.b.position.x, p.z - f.b.position.z);
        if (f.state === 0) { f.t += dt; f.b.rotation.x = Math.sin(f.t * 3 + f.ph) > 0.6 ? 0.5 : 0; if (Math.sin(f.t * 0.9 + f.ph * 2) > 0.985) f.b.rotation.y += 0.8; flap(f.b, 1.35);
          if (d < 6.5) { f.state = 1; f.t = 0; f.b.rotation.x = -0.3; if (f === flock[0]) audio()?.flutter(); f.dir.set(f.b.position.x - p.x, 0, f.b.position.z - p.z).normalize().add(new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(0.6)).normalize(); f.b.rotation.y = Math.atan2(f.dir.x, f.dir.z); } }
        else if (f.state === 1) { f.t += dt; f.b.position.addScaledVector(f.dir, dt * (4 + f.t * 3)); f.b.position.y += dt * (2.2 + f.t * 1.5); flap(f.b, Math.sin(t * 26 + f.ph) * 1.1); if (f.t > 5) { f.state = 2; f.b.visible = false; } }
        else if (Math.hypot(p.x - f.x, p.z - f.z) > 38) { f.state = 0; f.b.visible = true; f.b.position.set(f.x, groundY(f.x, f.z), f.z); f.b.rotation.x = 0; }
      }
      L.forEach((l, i) => { l.y -= l.v * dt; l.ph += dt * 2; const wx = p.x + l.x + Math.sin(l.ph) * 0.5, wz = p.z + l.z + Math.cos(l.ph * 0.7) * 0.5; if (l.y < groundY(wx, wz) - p.y * 0) { if (l.y < groundY(wx, wz)) { l.y = 9 + Math.random() * 6; l.x = (Math.random() - 0.5) * 32; l.z = (Math.random() - 0.5) * 32; } }
        o.position.set(wx, l.y, wz); o.rotation.set(l.ph, l.ph * 0.6, Math.sin(l.ph) * 1.2); o.scale.setScalar(l.s); o.updateMatrix(); leaves.setMatrixAt(i, o.matrix); });
      leaves.instanceMatrix.needsUpdate = true;
    },
  };
}
