// Set dressing for the house interior: the clutter of a home left in a hurry and shut up for years.
import * as THREE from 'three';
import { mats, plain, box, cyl, sph, grp, plane, M } from '../engine/mats.js';
import { canvasTex } from '../engine/textures.js';
import { fbm3, rng } from '../engine/noise.js';

export const cobwebTex = () => canvasTex(256, 256, (x, W, H) => {
  const R = rng(3); x.clearRect(0, 0, W, H); x.strokeStyle = 'rgba(225,225,215,0.5)'; x.lineWidth = 1;
  const spokes = []; for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI / 2 + R.range(-0.05, 0.05); spokes.push(a); x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * 250, Math.sin(a) * 250); x.stroke(); }
  for (let r = 22; r < 240; r += R.range(12, 24)) { x.beginPath(); spokes.forEach((a, i) => { const rr = r * (1 + R.range(-0.06, 0.06)), px = Math.cos(a) * rr, py = Math.sin(a) * rr; if (i) { const pa = spokes[i - 1], mx = Math.cos((a + pa) / 2) * rr * 0.9, my = Math.sin((a + pa) / 2) * rr * 0.9; x.quadraticCurveTo(mx, my, px, py); } else x.moveTo(px, py); }); x.stroke(); }
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 250); g.addColorStop(0, 'rgba(210,210,200,0.3)'); g.addColorStop(1, 'rgba(210,210,200,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 250, 0, Math.PI / 2); x.fill();
});
const drapeTex = () => canvasTex(128, 512, (x, W, H) => {
  const R = rng(9); x.clearRect(0, 0, W, H);
  for (let i = 0; i < W; i += 2) { const fold = Math.sin(i / W * Math.PI * 5) * 0.5 + 0.5, len = H * (0.86 + 0.1 * Math.sin(i * 0.21) + R.range(-0.03, 0.03)); const v = 120 + fold * 90 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i, 0, 2, len); }
  x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9; i++) { x.beginPath(); x.ellipse(R() * W, R.range(H * 0.35, H * 0.85), R.range(2, 7), R.range(8, 34), R.range(-0.3, 0.3), 0, 6.3); x.fill(); }
  x.globalCompositeOperation = 'source-atop'; const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(60,50,35,0.1)'); g.addColorStop(1, 'rgba(60,50,35,0.55)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
});
const stainTex = () => canvasTex(256, 256, (x, W, H) => {
  const R = rng(14); x.clearRect(0, 0, W, H);
  for (let i = 0; i < 14; i++) { const cx = W / 2 + R.range(-50, 50), cy = H / 2 + R.range(-50, 50), r = R.range(30, 80), g = x.createRadialGradient(cx, cy, r * 0.5, cx, cy, r); g.addColorStop(0, 'rgba(70,50,25,0.10)'); g.addColorStop(0.85, 'rgba(60,40,18,0.26)'); g.addColorStop(1, 'rgba(60,40,18,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
});
const portraitTex = (seed) => canvasTex(192, 256, (x, W, H) => {
  const R = rng(seed), g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#4a4234'); g.addColorStop(1, '#231d15'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  if (seed % 2) { x.fillStyle = '#1b1712'; x.beginPath(); x.ellipse(W / 2, H * 0.36, 30, 38, 0, 0, 6.3); x.fill(); x.beginPath(); x.moveTo(W * 0.14, H); x.quadraticCurveTo(W / 2, H * 0.42, W * 0.86, H); x.fill(); x.fillStyle = 'rgba(190,170,130,0.16)'; x.beginPath(); x.ellipse(W / 2 - 6, H * 0.34, 20, 28, 0, 0, 6.3); x.fill(); }
  else { x.fillStyle = '#6b6a52'; x.fillRect(0, H * 0.55, W, H); x.fillStyle = '#2a2a20'; for (let i = 0; i < 7; i++) { const tx = R() * W, th = R.range(50, 120); x.beginPath(); x.moveTo(tx - 14, H * 0.62); x.lineTo(tx, H * 0.62 - th); x.lineTo(tx + 14, H * 0.62); x.fill(); } x.fillStyle = 'rgba(200,190,150,0.5)'; x.fillRect(W * 0.3, H * 0.4, W * 0.3, H * 0.2); x.fillStyle = '#3a2a22'; x.beginPath(); x.moveTo(W * 0.26, H * 0.4); x.lineTo(W * 0.45, H * 0.28); x.lineTo(W * 0.64, H * 0.4); x.fill(); }
  for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '200,180,140'},0.06)`; x.fillRect(R() * W, R() * H, 2, 2); }
});
const ragRugTex = () => canvasTex(256, 128, (x, W, H) => { const R = rng(21), cols = ['#6a3a32', '#42504a', '#8a7a58', '#34384a', '#7a5a3a']; for (let i = 0; i < H; i += 6) { x.fillStyle = R.pick(cols); x.fillRect(0, i, W, 6); } for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '220,210,190'},0.08)`; x.fillRect(R() * W, R() * H, 3, 1); } });
const paperTex = () => canvasTex(128, 160, (x, W, H) => { x.fillStyle = '#cfc5a6'; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(40,34,26,0.55)'; x.fillRect(10, 10, W - 20, 10); for (let i = 0; i < 24; i++) x.fillRect(10 + (i % 2) * 56, 30 + Math.floor(i / 2) * 10, 48, 1.5); x.fillStyle = 'rgba(90,60,20,0.2)'; x.beginPath(); x.ellipse(80, 110, 34, 26, 0.4, 0, 6.3); x.fill(); });

export function lumpBox(w, h, d, seed, amt = 0.05, round = 0.12) {
  const g = new THREE.BoxGeometry(w, h, d, 14, 8, 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const ex = Math.abs(x) / (w / 2), ey = Math.abs(y) / (h / 2), ez = Math.abs(z) / (d / 2); const k = 1 - round * Math.pow(Math.max(0, (ex * ex + ey * ey + ez * ez - 1) / 2), 1); const n = (fbm3(x * 3 + seed, y * 3, z * 3, 3, seed) - 0.5) * amt * 2; p.setXYZ(i, x * k + n, y * k + n * 0.6, z * k + n); }
  g.computeVertexNormals(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * 1.2, uv.getY(i) * h * 1.2); return g;
}
const mesh = (parent, geo, mat, x, y, z, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };

export function dressInterior(scene, ROOM, solid, circles) {
  const { x0, x1, z0, z1, h, part } = ROOM, R = rng(5150), wd = mats.wood;
  const tmat = (tex, extra = {}) => new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 1, side: THREE.DoubleSide, depthWrite: false, ...extra });
  // ---------- shared: cobwebs, drapes, stains ----------
  const web = tmat(cobwebTex(), { opacity: 0.55 });
  const cob = (x, y, z, ry, rx = 0, s = 0.9) => { const p = plane(scene, x, y, z, s, s, web, { ry, rx }); p.userData.noAO = true; p.renderOrder = 4; };
  cob(x0 + 0.46, h - 0.46, z0 + 0.02, 0, Math.PI); cob(part - 0.55, h - 0.46, z1 - 0.02, Math.PI, Math.PI); cob(x0 + 0.02, h - 0.46, z1 - 0.47, Math.PI / 2, Math.PI); cob(x1 - 0.02, h - 0.4, z0 + 0.42, -Math.PI / 2, Math.PI, 0.8); cob(part + 0.5, h - 0.44, z1 - 0.02, Math.PI, Math.PI); cob(-2.4 + 0.75, 2.1 + 0.3, z0 + 0.5, 0.6, Math.PI, 0.6); cob(x0 + 0.34, 0.34, z1 - 0.02, Math.PI, 0, 0.66);
  const drape = (wx, wz, ry, col, half = false) => { const g = grp(scene, wx, 0, wz); g.rotation.y = ry; const m = tmat(drapeTex(), { color: col, alphaTest: 0.3, transparent: false, depthWrite: true }); const top = half ? 1.62 : 2.36, len = half ? 0.78 : 1.72;
    const rod = cyl(g, 0, top + 0.02, 0.06, 0.012, 0.012, 1.7, mats.iron, 6); rod.rotation.z = Math.PI / 2; rod.castShadow = false;
    for (const s of half ? [-0.3, 0.3] : [-0.68, 0.68]) { const geo = new THREE.PlaneGeometry(half ? 0.58 : 0.36, len, 10, 1), p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 34) * 0.03); geo.computeVertexNormals(); const d = mesh(g, geo, m, s, top - len / 2, 0.06, false); d.userData.noAO = true; } };
  drape(-3.5, z1 - 0.03, Math.PI, 0x6a4038); drape(-0.5, z1 - 0.03, Math.PI, 0x6a4038); drape(x0 + 0.03, 2.4, Math.PI / 2, 0x6a4038); drape(x0 + 0.03, -2.4, Math.PI / 2, 0x6a4038);
  drape(x1 - 0.03, 1.6, -Math.PI / 2, 0xb9b094, true); drape(2.6, z0 + 0.03, 0, 0xb9b094, true);
  const stain = tmat(stainTex(), { polygonOffset: true, polygonOffsetFactor: -3, side: THREE.FrontSide });
  for (const [x, z, s] of [[-4.2, -1.2, 2.4], [-0.8, 2.6, 1.8], [3.9, 2.2, 2.2], [2.2, -2.6, 1.5]]) plane(scene, x, h - 0.012, z, s, s * 0.8, stain, { rx: Math.PI / 2, rz: R() * 3 });
  plane(scene, x0 + 0.014, 1.5, 1.2, 1.6, 2.2, stain, { ry: Math.PI / 2 }); plane(scene, 4.6, 2.05, z0 + 0.92, 1.5, 1.3, tmat(stainTex(), { color: 0x000000, polygonOffset: true, polygonOffsetFactor: -3, opacity: 0.9 }));

  // ---------- living room ----------
  // dust-sheeted sofa under the south window
  const sheet = M('cloth', { color: 0xcfc8b4 }), sofa = grp(scene, -4.1, 0, z1 - 0.62);
  mesh(sofa, lumpBox(2.0, 0.5, 0.9, 3, 0.035, 0.1), sheet, 0, 0.27, 0); mesh(sofa, lumpBox(2.0, 0.62, 0.3, 5, 0.04, 0.12), sheet, 0, 0.72, 0.3);
  for (const s of [-1, 1]) mesh(sofa, lumpBox(0.3, 0.36, 0.9, 7 + s, 0.035, 0.14), sheet, s * 0.92, 0.6, 0);
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.06, 0.14, 24, 1, true), sheet); hem.scale.set(1.04, 1, 0.5); hem.position.y = 0.07; hem.material.side = THREE.DoubleSide; sofa.add(hem);
  solid(-4.1, z1 - 0.62, 2.1, 1.0);
  // armchair, reading table, books, a guttered candle
  const uph = M('cloth', { color: 0x3e4a3a }), ac = grp(scene, -0.25, 0, -2.0); ac.rotation.y = -0.75;
  mesh(ac, lumpBox(0.72, 0.3, 0.7, 11, 0.02, 0.2), uph, 0, 0.36, 0.02); mesh(ac, lumpBox(0.72, 0.8, 0.2, 13, 0.02, 0.2), uph, 0, 0.72, -0.3);
  for (const s of [-1, 1]) { mesh(ac, lumpBox(0.17, 0.42, 0.72, 15 + s, 0.015, 0.25), uph, s * 0.42, 0.45, 0); for (const z of [-0.3, 0.3]) cyl(ac, s * 0.38, 0.09, z, 0.03, 0.022, 0.18, wd, 8); }
  const thr = mesh(ac, lumpBox(0.5, 0.02, 0.6, 19, 0.02, 0), M('cloth', { color: 0x7a5a48 }), 0.05, 0.535, 0.05, false); thr.rotation.y = 0.2;
  circles.push([-0.25, -2.0, 0.52]);
  const rt = grp(scene, -1.05, 0, -2.75); cyl(rt, 0, 0.62, 0, 0.3, 0.3, 0.03, wd, 20); cyl(rt, 0, 0.31, 0, 0.03, 0.04, 0.6, wd, 8); cyl(rt, 0, 0.02, 0, 0.18, 0.2, 0.04, wd, 14); circles.push([-1.05, -2.75, 0.3]);
  const bk = box(rt, -0.06, 0.66, 0.03, 0.2, 0.035, 0.27, plain(0x4a2420, 0.8)); bk.rotation.y = 0.5; const bk2 = box(rt, -0.05, 0.695, 0.02, 0.17, 0.03, 0.24, plain(0x26382e, 0.8)); bk2.rotation.y = 0.2;
  cyl(rt, 0.13, 0.645, -0.1, 0.05, 0.04, 0.012, mats.brass, 12); cyl(rt, 0.13, 0.675, -0.1, 0.012, 0.014, 0.05, plain(0xd8d0b8, 0.5), 8); const sp = box(rt, 0.11, 0.68, 0.14, 0.11, 0.004, 0.035, plain(0x7c858c, 0.3, 1)); sp.rotation.y = -0.6;
  // tall case clock, stopped
  const ck = grp(scene, x0 + 0.24, 0, 1.28); ck.rotation.y = Math.PI / 2;
  box(ck, 0, 0.2, 0, 0.5, 0.4, 0.3, wd, { rot: true }); box(ck, 0, 1.0, 0, 0.36, 1.2, 0.24, wd, { rot: true }); box(ck, 0, 1.85, 0, 0.5, 0.5, 0.3, wd, { rot: true }); box(ck, 0, 2.13, 0, 0.56, 0.06, 0.34, wd);
  const face = canvasTex(128, 128, (x) => { x.fillStyle = '#d6cba6'; x.beginPath(); x.arc(64, 64, 62, 0, 6.3); x.fill(); x.strokeStyle = '#2a2418'; x.lineWidth = 2; x.beginPath(); x.arc(64, 64, 56, 0, 6.3); x.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; x.lineWidth = i % 3 ? 2 : 4; x.beginPath(); x.moveTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); x.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54); x.stroke(); } x.lineWidth = 4; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + 22, 64 - 18); x.stroke(); x.lineWidth = 2.5; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 - 8, 64 + 42); x.stroke(); });
  plane(ck, 0, 1.87, 0.152, 0.34, 0.34, new THREE.MeshStandardMaterial({ map: face, transparent: true, roughness: 0.6 })); plane(ck, 0, 1.0, 0.122, 0.2, 0.9, plain(0x0a0806, 0.2));
  cyl(ck, 0, 0.72, 0.09, 0.05, 0.05, 0.012, mats.brass, 16).rotation.x = Math.PI / 2; cyl(ck, 0, 1.05, 0.09, 0.004, 0.004, 0.66, mats.brass, 5);
  solid(x0 + 0.24, 1.28, 0.44, 0.6);
  // pictures: one hanging crooked, one fallen
  const pic = (x, y, z, ry, w, hh, seed, tilt = 0) => { const f = grp(scene, x, y, z); f.rotation.y = ry; f.rotation.z = tilt; for (const s of [-1, 1]) { box(f, 0, s * hh / 2, 0.012, w + 0.07, 0.045, 0.03, wd, { cast: false }); box(f, s * w / 2, 0, 0.012, 0.045, hh, 0.03, wd, { cast: false, rot: true }); } plane(f, 0, 0, 0.012, w, hh, new THREE.MeshStandardMaterial({ map: portraitTex(seed), roughness: 0.7 })); return f; };
  pic(-0.55, 1.62, z0 + 0.012, 0, 0.42, 0.56, 1, 0.07); pic(-2.0, 1.7, z1 - 0.012, Math.PI, 0.6, 0.44, 2, -0.02); pic(-5.0, 1.65, z1 - 0.012, Math.PI, 0.34, 0.44, 3, 0.03);
  const fallen = pic(x0 + 0.14, 0.27, -1.1, Math.PI / 2, 0.4, 0.5, 5, 0.0); fallen.rotation.z = 0; fallen.rotation.x = 0; fallen.rotateX(-0.22);
  plane(scene, x0 + 0.014, 1.6, -1.1, 0.4, 0.5, new THREE.MeshStandardMaterial({ color: 0xcdd6b8, transparent: true, opacity: 0.1, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }), { ry: Math.PI / 2 });
  // dead oil lamp hanging from the beam
  const ol = grp(scene, -2.3, h - 0.18, 0.5); cyl(ol, 0, -0.2, 0, 0.004, 0.004, 0.4, mats.iron, 5).castShadow = false; cyl(ol, 0, -0.5, 0, 0.11, 0.07, 0.09, mats.brass, 16); cyl(ol, 0, -0.42, 0, 0.03, 0.05, 0.08, mats.brass, 10);
  const chim = cyl(ol, 0, -0.3, 0, 0.035, 0.05, 0.18, plain(0xd8e0d8, 0.08, 0, { transparent: true, opacity: 0.25, depthWrite: false }), 12, { open: true }); chim.castShadow = false; const shade = cyl(ol, 0, -0.36, 0, 0.09, 0.2, 0.1, plain(0x5a6a56, 0.5, 0, { side: THREE.DoubleSide }), 20, { open: true });
  // coat hooks with a forgotten coat and hat beside the nailed door
  const hk = grp(scene, x0 + 0.03, 1.72, -0.98); box(hk, 0, 0, 0, 0.025, 0.09, 0.56, wd, { cast: false }); for (const z of [-0.2, 0, 0.2]) cyl(hk, 0.04, -0.01, z, 0.008, 0.008, 0.07, mats.iron, 6).rotation.z = Math.PI / 2;
  const coat = mesh(hk, lumpBox(0.12, 0.95, 0.4, 23, 0.03, 0.3), M('cloth', { color: 0x3a3430 }), 0.09, -0.52, -0.2); coat.scale.y = 1; const hat = cyl(hk, 0.11, 0.02, 0.2, 0.09, 0.1, 0.1, M('cloth', { color: 0x2c2823 }), 14); cyl(hk, 0.11, -0.03, 0.2, 0.17, 0.17, 0.012, M('cloth', { color: 0x2c2823 }), 18);
  // crate, newspaper stack, scattered pages and blown-in leaves
  const cr = grp(scene, 0.55, 0, 2.95); cr.rotation.y = 0.3; box(cr, 0, 0.22, 0, 0.6, 0.44, 0.45, mats.boards, { tile: 0.5 }); for (const s of [-1, 1]) box(cr, s * 0.3, 0.22, 0, 0.025, 0.46, 0.47, mats.boards, { tile: 0.5, rot: true }); solid(0.55, 2.95, 0.7, 0.55);
  const paper = new THREE.MeshStandardMaterial({ map: paperTex(), roughness: 0.95, side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) { const st = box(scene, 0.55 + R.range(-0.02, 0.02), 0.45 + i * 0.012, 2.95 + R.range(-0.02, 0.02), 0.3, 0.011, 0.4, plain(0xc4b998 - i * 0x010101, 0.95), { cast: false }); st.rotation.y = 0.3 + R.range(-0.08, 0.08); }
  for (const [x, z] of [[-1.3, -1.6], [-3.6, 1.9], [-4.6, 0.6], [-0.4, 0.9], [-3.2, -2.2], [2.2, 2.9], [0.2, -1.2]]) { const p = plane(scene, x, 0.006 + R() * 0.004, z, 0.2, 0.26, paper, { rx: -Math.PI / 2, recv: true }); p.rotation.z = R() * 6.283; }
  const leafM = new THREE.MeshStandardMaterial({ color: 0x6a4a26, roughness: 1, side: THREE.DoubleSide }), lg = new THREE.CircleGeometry(0.035, 5), lm = new THREE.InstancedMesh(lg, leafM, 70), o = new THREE.Object3D();
  for (let i = 0; i < 70; i++) { const nearWin = i < 30; o.position.set(nearWin ? x1 - 0.2 - Math.abs(R.range(0, 1.6) * R()) : x0 + 0.2 + R() * R() * 2.2, 0.006 + R() * 0.01, nearWin ? 1.6 + R.range(-1.2, 1.2) : R.range(-1.2, 1.2)); o.rotation.set(-Math.PI / 2 + R.range(-0.4, 0.4), 0, R() * 6.283); o.scale.set(R.range(0.6, 1.4), R.range(0.8, 1.6), 1); o.updateMatrix(); lm.setMatrixAt(i, o.matrix); }
  lm.receiveShadow = true; scene.add(lm);

  // ---------- kitchen ----------
  // dresser with plates and cups (south wall)
  const dr = grp(scene, 3.7, 0, z1 - 0.26), pw = mats.paleWood, china = plain(0xd9d4c4, 0.3), blue = plain(0x4a5f78, 0.35);
  box(dr, 0, 0.45, 0, 1.6, 0.9, 0.5, pw, { rot: true }); box(dr, 0, 0.92, 0, 1.68, 0.04, 0.56, pw); box(dr, 0, 1.55, -0.2, 1.6, 1.24, 0.04, pw, { rot: true }); for (const s of [-1, 1]) box(dr, s * 0.79, 1.55, -0.1, 0.03, 1.24, 0.26, pw, { rot: true }); box(dr, 0, 2.19, -0.08, 1.7, 0.05, 0.34, pw);
  for (const y of [1.32, 1.72]) { box(dr, 0, y, -0.09, 1.55, 0.025, 0.24, pw, { cast: false }); for (let x = -0.62; x < 0.7; x += 0.21) { if (R() < 0.2) continue; const pl = cyl(dr, x, y + 0.115, -0.15, 0.1, 0.1, 0.012, R() < 0.3 ? blue : china, 18); pl.rotation.x = Math.PI / 2 - 0.18; pl.castShadow = false; } }
  for (let i = 0; i < 4; i++) { const c = cyl(dr, -0.5 + i * 0.16, 0.975, 0.1, 0.035, 0.028, 0.065, i % 2 ? blue : china, 12); c.castShadow = false; } const jug = cyl(dr, 0.5, 1.03, 0.05, 0.05, 0.07, 0.18, china, 14);
  for (const s of [-0.4, 0.4]) { box(dr, s, 0.45, 0.255, 0.7, 0.72, 0.012, M('darkWood', { color: 0xc4b092 }), { rot: true, cast: false }); sph(dr, s * 0.3, 0.5, 0.27, 0.014, mats.brass, 1, 1, 1, 8); }
  const drawer = box(dr, 0.4, 0.8, 0.12, 0.66, 0.12, 0.3, pw); sph(drawer, 0, 0, 0.16, 0.016, mats.brass, 1, 1, 1, 8); const battery = cyl(drawer, 0.1, 0.04, 0.02, 0.03, 0.03, 0.13, plain(0x8a3a2a, 0.5, 0.2), 10); battery.rotation.z = Math.PI / 2; solid(3.7, z1 - 0.3, 1.7, 0.6);
  // rag rug, firewood, kettle, hanging herbs, bucket and broom, stool, crocks
  plane(scene, 4.3, 0.008, -1.75, 1.5, 0.8, new THREE.MeshStandardMaterial({ map: ragRugTex(), roughness: 1 }), { rx: -Math.PI / 2, recv: true }).rotation.z = 0.08;
  const bark = M('bark'); for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) { const l = cyl(scene, x1 - 0.32, 0.07 + r * 0.115, -2.35 + i * 0.13 + r * 0.065, 0.06, 0.065, 0.5, bark, 8); l.rotation.z = Math.PI / 2; l.rotation.y = R.range(-0.06, 0.06); } solid(x1 - 0.3, -2.15, 0.56, 0.6);
  const kt = grp(scene, 4.95, 0.1, -2.95); sph(kt, 0, 0.1, 0, 0.11, mats.iron, 1, 0.8, 1, 16); cyl(kt, 0, 0.19, 0, 0.05, 0.06, 0.02, mats.iron, 12); const spout = cyl(kt, 0.13, 0.13, 0, 0.012, 0.022, 0.12, mats.iron, 8); spout.rotation.z = -0.9; const kh = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.008, 5, 14, Math.PI), mats.iron); kh.position.y = 0.17; kt.add(kh);
  const herb = new THREE.MeshStandardMaterial({ color: 0x5c5a34, roughness: 1 }); for (let i = 0; i < 6; i++) { const hb = grp(scene, 2.0 + i * 0.55 + R.range(-0.08, 0.08), h - 0.2, -1.2 + R.range(-0.05, 0.05)); cyl(hb, 0, -0.06, 0, 0.003, 0.003, 0.14, plain(0x8a7a58, 1), 4).castShadow = false; const b = new THREE.Mesh(new THREE.ConeGeometry(R.range(0.05, 0.08), R.range(0.22, 0.34), 7, 3), herb), p = b.geometry.attributes.position; for (let k = 0; k < p.count; k++) p.setX(k, p.getX(k) + (R() - 0.5) * 0.025); b.geometry.computeVertexNormals(); b.rotation.x = Math.PI; b.position.y = -0.27; b.castShadow = true; hb.add(b); hb.rotation.z = R.range(-0.08, 0.08); if (i % 3 === 2) herb.color.offsetHSL(0, 0, 0); }
  const bu = grp(scene, x1 - 0.42, 0, 2.9); const bkt = cyl(bu, 0, 0.15, 0, 0.16, 0.13, 0.3, M('metal', { color: 0x7a7f80, metal: 0.8, rough: 1 }), 16, { open: true }); bkt.material.side = THREE.DoubleSide; cyl(bu, 0, 0.012, 0, 0.13, 0.13, 0.02, mats.iron, 14); const bh = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.006, 5, 16, Math.PI), mats.iron); bh.position.y = 0.29; bh.rotation.x = 1.1; bu.add(bh); circles.push([x1 - 0.42, 2.9, 0.22]);
  const br = grp(scene, x1 - 0.12, 0, 2.45); br.rotation.z = 0.16; cyl(br, 0, 0.8, 0, 0.014, 0.014, 1.4, pw, 6); const bris = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 9, 1, true), plain(0x9a8450, 1, 0, { side: THREE.DoubleSide })); bris.position.y = 0.17; bris.scale.z = 0.5; bris.castShadow = true; br.add(bris);
  const sto = grp(scene, 1.85, 0, -2.3); cyl(sto, 0, 0.46, 0, 0.16, 0.16, 0.035, pw, 14); for (let i = 0; i < 3; i++) cyl(sto, Math.cos(i * 2.09) * 0.12, 0.23, Math.sin(i * 2.09) * 0.12, 0.016, 0.02, 0.46, pw, 6); circles.push([1.85, -2.3, 0.2]);
  for (const [x, z, s] of [[1.62, -3.38, 1], [1.62, -2.98, 0.75]]) { const c = new THREE.Mesh(new THREE.LatheGeometry([[0.1, 0], [0.15, 0.08], [0.16, 0.26], [0.12, 0.36], [0.1, 0.38], [0.11, 0.4]].map(([r, y]) => new THREE.Vector2(r * s, y * s)), 16), plain(s === 1 ? 0x6a4a34 : 0x8a8474, 0.35)); c.position.set(x, 0, z); c.castShadow = c.receiveShadow = true; scene.add(c); }
  // on the counter: stacked dishes, board and loaf-end, bottles on the sill, a draped towel
  const cy0 = 0.925; for (let i = 0; i < 5; i++) cyl(scene, 1.75, cy0 + 0.008 + i * 0.014, z0 + 0.4, 0.11 - i * 0.004, 0.09, 0.012, china, 18).castShadow = false; cyl(scene, 1.75, cy0 + 0.11, z0 + 0.4, 0.07, 0.045, 0.06, blue, 14);
  const cb = box(scene, 3.45, cy0 + 0.012, z0 + 0.42, 0.42, 0.024, 0.26, wd, { rot: true }); cb.rotation.y = 0.2; sph(scene, 3.4, cy0 + 0.06, z0 + 0.42, 0.07, plain(0x7a5a34, 0.9), 1.3, 0.75, 1, 12); const kn = box(scene, 3.56, cy0 + 0.03, z0 + 0.45, 0.2, 0.004, 0.024, plain(0x8a9094, 0.35, 1)); kn.rotation.y = 0.7;
  for (const [dx, hh, col] of [[-0.3, 0.2, 0x35503a], [-0.12, 0.26, 0x5a3a22], [0.2, 0.16, 0x6f8f98]]) { const b = cyl(scene, 2.6 + dx, 0.87 + hh / 2, z0 - 0.06, 0.03, 0.035, hh, plain(col, 0.1, 0, { transparent: true, opacity: 0.7 }), 10); b.castShadow = false; cyl(scene, 2.6 + dx, 0.87 + hh + 0.03, z0 - 0.06, 0.011, 0.02, 0.06, plain(col, 0.1, 0, { transparent: true, opacity: 0.7 }), 8).castShadow = false; }
  const tw = mesh(scene, lumpBox(0.3, 0.5, 0.02, 31, 0.012, 0), M('cloth', { color: 0xb9ae94 }), 2.0, 0.68, z0 + 0.715, false);
  // table setting left mid-meal
  const [tx, tz] = [3.6, 0.4]; cyl(scene, tx - 0.05, 0.795, tz + 0.22, 0.1, 0.08, 0.012, china, 18).castShadow = false; const fk = box(scene, tx - 0.22, 0.79, tz + 0.2, 0.014, 0.004, 0.16, plain(0x8a9094, 0.35, 1), { cast: false }); fk.rotation.y = 0.2;
  const cup = cyl(scene, tx + 0.18, 0.82, tz + 0.02, 0.036, 0.03, 0.07, china, 12); const cnd = cyl(scene, tx - 0.55, 0.83, tz - 0.2, 0.014, 0.016, 0.09, plain(0xd8d0b8, 0.5), 8); cyl(scene, tx - 0.55, 0.79, tz - 0.2, 0.05, 0.05, 0.012, mats.brass, 12);
  return { drawer, battery };
}
