// The clearing and surrounding forest: one continuous walkable space around the white house.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { fbm2, noise2, rng, smooth, clamp, lerp } from '../engine/noise.js';
import { pbr, canvasTex } from '../engine/textures.js';
import { M, grp, box } from '../engine/mats.js';
import { Tree } from '@dgreenheck/ez-tree';
import { ezTree, broadleafTree, coniferTree, instanceTrees, foliageMat, barkMat, crossCards, fernGeo, bushGeo, rockGeo, scatter, tube, wind } from './vegetation.js';
import { buildHouseExterior, HOUSE } from './house.js';
import * as props from './props.js';
import { buildLife } from './life.js';

export const SUN = new THREE.Vector3(-0.56, 0.70, 0.44).normalize();
/** 0 = mid-afternoon, 1 = last light. Play time moves it; both the clearing and the house read from it. */
export const duskOf = (s) => (s ? clamp(((s.time || 0) - 180) / 900) : 0);
export function aimSun(d) { SUN.set(lerp(-0.56, -0.84, d), lerp(0.70, 0.21, d), lerp(0.44, 0.3, d)).normalize(); return SUN; }
const PATHS = [
  [[-6.6, 0], [-9.5, 0.4], [-13.5, 0.2], [-20, -1.2], [-29, 0.5], [-44, -2]],
  [[-9.5, 0.4], [-9.2, -6], [-4, -8.6], [3, -8.4], [8.6, -6], [9.4, 1.4], [8.4, 6.6], [2, 8.4], [-5, 8.2], [-9.4, 5.5], [-9.5, 0.4]],
  [[3, -8.4], [3.5, -15], [1, -24], [3, -34], [0, -47]],
];
function segD(px, pz, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1]; const t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz)); return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t); }
export function pathD(x, z) { let d = 1e9; for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) d = Math.min(d, segD(x, z, p[i], p[i + 1])); return d + (noise2(x * 0.7, z * 0.7, 5) - 0.5) * 0.7; }
const houseD = (x, z) => Math.hypot(Math.max(Math.abs(x) - HOUSE.hw, 0), Math.max(Math.abs(z) - HOUSE.hd, 0));
export const clearingMask = (x, z) => 1 - smooth(8, 15, houseD(x * 0.9, z) + (fbm2(x * 0.07, z * 0.07, 3, 9) - 0.5) * 10);
export function terrainH(x, z) {
  const k = smooth(4, 24, houseD(x, z));
  let h = ((fbm2(x * 0.018 + 10, z * 0.018, 4, 1) - 0.5) * 9 + (fbm2(x * 0.09, z * 0.09, 3, 2) - 0.5) * 1.1) * k;
  h += (fbm2(x * 0.5, z * 0.5, 2, 4) - 0.5) * 0.12 * smooth(1.5, 5, houseD(x, z));
  h -= 0.07 * (1 - smooth(0.5, 1.3, pathD(x, z)));
  return h;
}
const BOUNDS = { x0: -40, x1: 40, z0: -44, z1: 32 };

export function buildOutdoor(gfx) {
  const q = gfx.q, scene = new THREE.Scene(), R = rng(2024), zoneInfo = {};
  const solids = [], circles = [];
  // --- sky, sun, atmosphere ---
  const sky = new Sky(); sky.scale.setScalar(380); const su = sky.material.uniforms;
  su.turbidity.value = 4.5; su.rayleigh.value = 2.1; su.mieCoefficient.value = 0.012; su.mieDirectionalG.value = 0.86; su.sunPosition.value.copy(SUN);
  const pm = new THREE.PMREMGenerator(gfx.renderer), es = new THREE.Scene(); es.add(sky); scene.environment = pm.fromScene(es, 0, 1, 500).texture; pm.dispose();
  scene.add(sky); scene.environmentIntensity = 0.3;
  const fogCol = new THREE.Color(0.62, 0.66, 0.6); scene.fog = new THREE.FogExp2(fogCol, 0.0125); scene.background = fogCol;
  const hemi = new THREE.HemisphereLight(0xbfd4e6, 0x4a4630, 0.6); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffdcae, 7.5); sun.castShadow = true; sun.shadow.mapSize.set(q.shadow, q.shadow);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 190 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06; sun.shadow.radius = 2.5;
  scene.add(sun, sun.target);

  // distant range: an invented skyline, hazed toward the horizon colour at its foot
  { const N = 220, RAD = 335, pos = [], col = [], idx = [], c = new THREE.Color();
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const ridge = 1 - Math.abs(fbm2(ca * 2.2 + 5, sa * 2.2, 4, 61) - 0.5) * 2, hgt = 40 + 190 * Math.pow(ridge, 2.2) * (0.55 + 0.45 * fbm2(ca * 0.8, sa * 0.8 + 3, 2, 67)) + 14 * fbm2(ca * 14, sa * 14, 2, 71);
      for (const [t, y] of [[0, -20], [0.45, hgt * 0.45], [0.75, hgt * 0.75], [1, hgt]]) { pos.push(ca * RAD, y, sa * RAD - 8);
        const snow = smooth(95, 135, y + 22 * fbm2(ca * 9, sa * 9 + t * 3, 2, 73)); c.setRGB(lerp(0.38, 0.93, snow), lerp(0.47, 0.95, snow), lerp(0.6, 1.0, snow)).lerp(fogCol, 1 - smooth(0, 0.55, t)).multiplyScalar(1.5); col.push(c.r, c.g, c.b); }
      if (i < N) for (let k = 0; k < 3; k++) { const p = i * 4 + k; idx.push(p, p + 1, p + 4, p + 1, p + 5, p + 4); } }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); mg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); mg.setIndex(idx);
    const mm = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })); zoneInfo.range = mm.material; mm.userData.noAO = true; mm.frustumCulled = false; scene.add(mm); }

  // --- terrain ---
  const SIZE = 260, SEG = 200, CX = 0, CZ = -8;
  const tg = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); tg.rotateX(-Math.PI / 2); tg.translate(CX, 0, CZ);
  const tp = tg.attributes.position; for (let i = 0; i < tp.count; i++) tp.setY(i, terrainH(tp.getX(i), tp.getZ(i))); tg.computeVertexNormals();
  const macro = canvasTex(1024, 1024, (x, W, H) => {
    const img = x.createImageData(W, H), d = img.data;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const wx = CX + (i / W - 0.5) * SIZE, wz = CZ + (j / H - 0.5) * SIZE;
      const cm = clearingMask(wx, wz), n = fbm2(wx * 0.11, wz * 0.11, 4, 7), n2 = fbm2(wx * 0.45, wz * 0.45, 3, 12);
      let r = lerp(0.36, 0.42, n), g = lerp(0.27, 0.33, n), b = lerp(0.17, 0.2, n);        // leaf litter
      const moss = smooth(0.5, 0.68, fbm2(wx * 0.06 + 40, wz * 0.06, 3, 3)); r = lerp(r, 0.24, moss * 0.7); g = lerp(g, 0.34, moss * 0.7); b = lerp(b, 0.13, moss * 0.7);
      const gk = cm * (0.75 + 0.5 * n2); r = lerp(r, 0.30 + 0.08 * n, gk); g = lerp(g, 0.39 + 0.06 * n, gk); b = lerp(b, 0.14, gk);
      const pk = 1 - smooth(0.45, 1.25, pathD(wx, wz)); r = lerp(r, 0.6, pk); g = lerp(g, 0.5, pk); b = lerp(b, 0.36, pk);
      const hk = 1 - smooth(0.2, 1.1, houseD(wx, wz)); r = lerp(r, 0.3, hk * 0.8); g = lerp(g, 0.26, hk * 0.8); b = lerp(b, 0.2, hk * 0.8);
      const k = (j * W + i) * 4; d[k] = r * 255; d[k + 1] = g * 255; d[k + 2] = b * 255; d[k + 3] = 255;
    }
    x.putImageData(img, 0, 0);
  });
  macro.flipY = false; // uv.y of the rotated plane already runs with +z
  const gd = pbr('ground'), gp = pbr('groundPath'), detail = gd.map.clone(), dn = gd.normalMap.clone(), pathTex = gp.map.clone(); detail.repeat.set(90, 90); dn.repeat.set(90, 90);
  const MS = 512, md = new Uint8Array(MS * MS * 4); for (let j = 0; j < MS; j++) for (let i = 0; i < MS; i++) { const v = (1 - smooth(0.45, 1.3, pathD(CX + ((i + 0.5) / MS - 0.5) * SIZE, CZ + ((j + 0.5) / MS - 0.5) * SIZE))) * 255, k = (j * MS + i) * 4; md[k] = md[k + 1] = md[k + 2] = v; md[k + 3] = 255; }
  const pathMask = new THREE.DataTexture(md, MS, MS, THREE.RGBAFormat); pathMask.magFilter = THREE.LinearFilter; pathMask.minFilter = THREE.LinearFilter; pathMask.needsUpdate = true;
  const tm = new THREE.MeshStandardMaterial({ map: macro, normalMap: dn, roughness: 0.96, normalScale: new THREE.Vector2(1.3, 1.3) });
  tm.onBeforeCompile = (s) => { s.uniforms.tDetail = { value: detail }; s.uniforms.tPath = { value: pathTex }; s.uniforms.tMask = { value: pathMask }; s.fragmentShader = 'uniform sampler2D tDetail; uniform sampler2D tPath; uniform sampler2D tMask;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    float pm = texture2D(tMask, vMapUv).r; vec3 det = mix(texture2D(tDetail, vMapUv * 90.0).rgb, texture2D(tPath, vMapUv * 110.0).rgb, pm); vec3 det2 = mix(texture2D(tDetail, vMapUv * 17.3).rgb, vec3(0.5), 0.35 + 0.5 * pm); diffuseColor.rgb *= det * det2 * ${gd.scan ? '4.0' : '3.4'};`); };
  // PlaneGeometry uv.y runs opposite to z after rotation; flip to match macro texture rows
  const tuv = tg.attributes.uv; for (let i = 0; i < tuv.count; i++) tuv.setY(i, 1 - tuv.getY(i));
  const terrain = new THREE.Mesh(tg, tm); terrain.receiveShadow = true; scene.add(terrain);

  // --- house, mailbox ---
  const house = buildHouseExterior(scene);
  solids.push([-HOUSE.hw - 0.2, HOUSE.hw + 0.2, -HOUSE.hd - 0.2, HOUSE.hd + 0.2], [-HOUSE.hw - 1.0, -HOUSE.hw, -0.9, 0.9]);
  const MB = { x: -10.9, z: 2.3 };
  const mb = props.mailbox(); mb.position.set(MB.x, terrainH(MB.x, MB.z) - 0.05, MB.z); mb.rotation.set(0.03, -Math.PI / 2 + 0.25, -0.04); scene.add(mb);
  circles.push([MB.x, MB.z, 0.28]);
  const leaf = props.leaflet(); leaf.position.set(0, 0.04, 0.05); leaf.rotation.x = 0.02; mb.children[2].add(leaf);

  // --- forest ---
  let variants;
  try { variants = [ezTree(Tree, 'Oak Medium', 15, 101), ezTree(Tree, 'Ash Medium', 18, 202), ezTree(Tree, 'Aspen Medium', 13, 303, { color: 0xe6e8c4 }), ezTree(Tree, 'Pine Medium', 24, 404, { translucency: 0.25, color: 0xc4d0bc }), ezTree(Tree, 'Pine Large', 19, 505, { translucency: 0.25, color: 0xc4d0bc })]; zoneInfo.trees = 'ez-tree: ' + variants.map((v) => Math.round(v.tris)).join(', ') + ' tris'; }
  catch (e) { console.warn('EZ-Tree failed, using built-in generator', e); variants = [broadleafTree(11, 15), broadleafTree(23, 18), broadleafTree(37, 13), coniferTree(5, 24), coniferTree(9, 19)]; zoneInfo.trees = 'built-in'; }
  const lists = variants.map(() => []);
  const addTree = (v, x, z, s, ry) => { lists[v].push({ x, y: terrainH(x, z), z, s, ry, tint: R() }); if (x > BOUNDS.x0 - 4 && x < BOUNDS.x1 + 4 && z > BOUNDS.z0 - 4 && z < BOUNDS.z1 + 4) circles.push([x, z, variants[v].height * (v < 3 ? 0.03 : 0.02) * s * 1.25 + 0.22]); };
  for (const [v, x, z, s] of [[1, -15.5, -10.5, 1.2], [0, -14, 11.5, 1.15], [2, 12.5, -13, 1.2], [1, 13.5, 10.5, 1.05], [3, -19, 4, 1.0], [0, 2, 15, 1.1], [4, -3, -15.5, 1.1], [3, 16, -2, 1.05], [0, -22, -6, 1.0]]) addTree(v, x, z, s, R() * 6.283);
  const SP = 6.4;
  for (let gx = -115; gx <= 115; gx += SP) for (let gz = -122; gz <= 100; gz += SP) {
    const x = gx + R.range(-2.6, 2.6), z = gz + R.range(-2.6, 2.6), rad = Math.hypot(x, z + 8);
    if (rad > 118 || clearingMask(x, z) > 0.12 || pathD(x, z) < 2.3) { R(); continue; }
    const inside = x > BOUNDS.x0 && x < BOUNDS.x1 && z > BOUNDS.z0 && z < BOUNDS.z1;
    if (R() > (inside ? 0.78 : rad < 75 ? 0.62 : 0.4) * q.trees) continue;
    const v = R() < 0.58 ? R.int(0, 2) : R.int(3, 4);
    addTree(v, x, z, R.range(0.8, 1.3), R() * 6.283);
  }
  const bark = barkMat(), leafM = foliageMat('broad', { sway: 0.07 }), needleM = foliageMat('needle', { sway: 0.05, translucency: 0.3 });
  variants.forEach((t, i) => instanceTrees(scene, t, lists[i], bark, i < 3 ? leafM : needleM));

  // understory: grass, ferns, bushes, rocks, logs
  const grassM = foliageMat('grass', { sway: 0.09, heightSway: true, translucency: 0.35 }), fernM = foliageMat('fern', { sway: 0.03, heightSway: true, translucency: 0.4 }), bushM = foliageMat('broad', { sway: 0.03, translucency: 0.4, color: 0xb8c4a0 });
  const grassGeo = crossCards(3, 0.8, 0.44), chunks = new Map();
  const nG = Math.floor(52000 * q.grass);
  for (let i = 0; i < nG; i++) {
    const x = R.range(BOUNDS.x0 - 6, BOUNDS.x1 + 6), z = R.range(BOUNDS.z0 - 6, BOUNDS.z1 + 6), cm = clearingMask(x, z);
    const dens = Math.max(cm, 0.1 + 0.25 * smooth(0.45, 0.6, fbm2(x * 0.08, z * 0.08, 3, 21)));
    if (R() > dens || pathD(x, z) < 0.85 || houseD(x, z) < 0.35 || (x < -HOUSE.hw && x > -HOUSE.hw - 2 && Math.abs(z) < 1.4)) continue;
    const n = fbm2(x * 0.3, z * 0.3, 2, 8), tall = fbm2(x * 0.12 + 7, z * 0.12, 2, 31), s = R.range(0.7, 1.3) * (0.45 + 0.9 * tall) * (0.75 + 0.35 * cm) * (0.45 + 0.55 * smooth(0.85, 3.2, pathD(x, z))), dry = R() * 0.5 + (1 - cm) * 0.2;
    const key = Math.floor(x / 18) + ',' + Math.floor(z / 18); if (!chunks.has(key)) chunks.set(key, []);
    chunks.get(key).push({ x, y: terrainH(x, z) - 0.03, z, sx: s, sy: s * R.range(0.8, 1.5), sz: s, ry: R() * 6.283, col: [0.8 + dry * 0.55 + n * 0.15, 0.8 + dry * 0.22 + n * 0.1, 0.62 + dry * 0.15] });
  }
  for (const list of chunks.values()) scatter(scene, grassGeo, grassM, list, { cast: false, noAO: true });
  const ferns = [], bushes = [], rocks = [];
  for (let i = 0; i < 2600 * q.grass + 500; i++) {
    const x = R.range(BOUNDS.x0 - 12, BOUNDS.x1 + 12), z = R.range(BOUNDS.z0 - 12, BOUNDS.z1 + 12), cm = clearingMask(x, z);
    if (cm > 0.55 || pathD(x, z) < 1.2) continue;
    const k = R();
    if (k < 0.7) ferns.push({ x, y: terrainH(x, z) - 0.02, z, s: R.range(0.7, 1.5), ry: R() * 6.283, col: [R.range(0.7, 1), R.range(0.85, 1), 0.7] });
    else if (k < 0.93) bushes.push({ x, y: terrainH(x, z) - 0.1, z, s: R.range(0.8, 1.9), ry: R() * 6.283 });
    else { const s = R.range(0.25, 1.1); rocks.push({ x, y: terrainH(x, z) - 0.1 * s, z, sx: s * R.range(0.8, 1.4), sy: s * R.range(0.6, 1), sz: s, ry: R() * 6.283, col: [R.range(0.75, 1), R.range(0.8, 1), R.range(0.7, 0.9)] }); if (s > 0.55) circles.push([x, z, s * 0.85]); }
  }
  for (const [x, z, s] of [[-12.6, -2.8, 0.55], [9.5, 9.5, 0.8], [-7.6, 7.4, 0.35], [7.5, -9.5, 0.5]]) rocks.push({ x, y: terrainH(x, z) - 0.08, z, sx: s * 1.3, sy: s * 0.8, sz: s, ry: R() * 6, col: [0.85, 0.9, 0.8] });
  scatter(scene, fernGeo(), fernM, ferns, { cast: false, noAO: true });
  scatter(scene, bushGeo(3), bushM, bushes, { cast: true, noAO: true, depthMat: bushM.userData.depth });
  scatter(scene, rockGeo(4), M('rock', { color: 0xb9bdb0 }), rocks);
  // shrubs hugging the foundation
  const fnd = []; for (let i = 0; i < 26; i++) { const side = R.int(0, 3), t = R.range(-1, 1); let x, z; if (side === 0) { x = t * 5.6; z = 4.75; } else if (side === 1) { x = t * 5.6; z = -4.75; } else if (side === 2) { x = 6.75; z = t * 3.4; if (Math.abs(z - HOUSE.win.z) < 1.3) continue; } else { x = -6.7; z = t * 3.6; if (Math.abs(z) < 1.9) continue; } fnd.push({ x, y: 0, z, s: R.range(0.6, 1.25), ry: R() * 6 }); }
  scatter(scene, bushGeo(8), bushM, fnd, { cast: true, noAO: true, depthMat: bushM.userData.depth });
  for (const [x, z, ry, L] of [[-18, 9, 0.5, 5], [14, -19, 2.1, 6.5], [22, 12, 1.2, 4.5], [-25, -18, 2.7, 6]]) {
    const y = terrainH(x, z) + 0.22, pts = []; for (let i = 0; i <= 5; i++) pts.push(new THREE.Vector3((i / 5 - 0.5) * L, Math.sin(i * 1.3) * 0.04, 0));
    const m = new THREE.Mesh(tube(pts, [0.3, 0.31, 0.29, 0.28, 0.26, 0.24], 12, 0.35), bark); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m);
    const c = Math.cos(ry), s = Math.sin(ry); for (let i = -2; i <= 2; i++) circles.push([x + c * i * L / 5, z - s * i * L / 5, 0.42]);
  }

  // motes drifting in the light
  const moteN = 260, mp = new Float32Array(moteN * 3); for (let i = 0; i < moteN; i++) { mp[i * 3] = R.range(-14, 14); mp[i * 3 + 1] = R.range(0.2, 6); mp[i * 3 + 2] = R.range(-14, 14); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ color: 0xfff0c8, size: 0.02, map: props.glowSprite(0xffffff, 1).material.map, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(motes);

  const kw = house.getObjectByName('kitchenWindow'), lower = kw.userData.lower, dark = kw.getObjectByName('dark');
  // a dim glimpse of the kitchen, so the open window is not a black hole
  dark.material = new THREE.MeshBasicMaterial({ fog: false, map: canvasTex(128, 160, (x, W, H) => { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#15110c'); g.addColorStop(0.6, '#2a2218'); g.addColorStop(1, '#0c0a07'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = '#3d3122'; x.fillRect(18, 96, 80, 7); x.fillRect(24, 103, 6, 50); x.fillRect(86, 103, 6, 50); x.fillStyle = '#4a3b28'; x.beginPath(); x.ellipse(44, 88, 11, 9, 0, 0, 6.3); x.fill(); x.fillStyle = '#211a12'; x.fillRect(70, 20, 50, 60); x.filter = 'blur(3px)'; x.drawImage(x.canvas, 0, 0); }) });
  const life = buildLife(scene, terrainH, gfx);
  // shafts of light standing in the gaps between the trees; they lie along the sun's direction and turn to face the viewer
  // soft at both ends and both edges, broken into a few uneven streaks
  const beamTex = canvasTex(64, 256, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.22, 'rgba(255,255,255,0.8)'); g.addColorStop(0.62, 'rgba(255,255,255,0.42)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 256);
    x.globalCompositeOperation = 'destination-out'; const R = rng(41);
    for (let i = 0; i < 64; i += 2) { x.fillStyle = `rgba(0,0,0,${(0.55 * R() * R()).toFixed(3)})`; x.fillRect(i, 0, 2 + (R() * 5 | 0), 256); }
    const h = x.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(0.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)');
    x.fillStyle = h; x.fillRect(0, 0, 64, 256);
  });
  const shaftMat = new THREE.MeshBasicMaterial({ map: beamTex, color: new THREE.Color(1.0, 0.84, 0.58), transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const shafts = [], SR = rng(909);
  for (let i = 0; i < 260 && shafts.length < (gfx.qName === 'low' ? 14 : 26); i++) {
    const x = SR.range(BOUNDS.x0 + 4, BOUNDS.x1 - 4), z = SR.range(BOUNDS.z0 + 4, BOUNDS.z1 - 4), cm = clearingMask(x, z), onPath = pathD(x, z) < 2.6;
    if (!((cm > 0.04 && cm < 0.6) || (onPath && cm < 0.5)) || shafts.some((s) => Math.hypot(s.x - x, s.z - z) < 5.5)) continue;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shaftMat.clone()); m.matrixAutoUpdate = false; m.frustumCulled = false; m.userData.noAO = true; m.renderOrder = 6; scene.add(m);
    shafts.push({ m, x, z, y: terrainH(x, z), w: SR.range(2.4, 5.2), len: SR.range(17, 26), ph: SR() * 6.283, k: SR.range(0.6, 1.1) });
  }
  const _a = new THREE.Vector3(), _c = new THREE.Vector3(), _x = new THREE.Vector3(), _z = new THREE.Vector3(), _p = new THREE.Vector3();
  const door = mb.userData.door;
  const zone = {
    name: 'outdoor', scene, dark: false, ambience: 'forest', info: zoneInfo,
    env: { sat: 1.24, warm: 0.35, exposure: 0.68, rays: 0.36, bloom: 0.16, sunDir: SUN, ao: 0.85 },
    spawn: { start: [-15.5, 0.6, -Math.PI / 2], window: [7.3, HOUSE.win.z, Math.PI / 2] },
    groundY: terrainH,
    surface: (x, z) => (pathD(x, z) < 0.9 ? 'dirt' : (x < -HOUSE.hw && x > -HOUSE.hw - 1.9 && Math.abs(z) < 1.2) ? 'stone' : 'grass'),
    roomAt(x, z) {
      if (houseD(x, z) > 15) return 'forest';
      if (x < -HOUSE.hw && Math.abs(z) <= Math.abs(x) - 2) return 'west';
      if (x > HOUSE.hw && Math.abs(z) <= Math.abs(x) - 2) return 'behind';
      return z < 0 ? 'north' : 'south';
    },
    blocked(x, z, r) {
      if (x < BOUNDS.x0 || x > BOUNDS.x1 || z < BOUNDS.z0 || z > BOUNDS.z1) return 'edge';
      for (const b of solids) if (x > b[0] - r && x < b[1] + r && z > b[2] - r && z < b[3] + r) return true;
      for (const c of circles) { const dx = x - c[0], dz = z - c[1], rr = c[2] + r; if (dx * dx + dz * dz < rr * rr) return true; }
      return false;
    },
    interactables: [
      { id: 'mailbox', pos: new THREE.Vector3(MB.x - 0.35, 1.2, MB.z), r: 2.0, label: (s) => (!s.flags.mail ? 'Open the mailbox' : s.items.leaflet === 'home' ? 'Take the leaflet' : null) },
      { id: 'frontdoor', pos: new THREE.Vector3(-HOUSE.hw - 0.3, 1.5, 0), r: 2.2, label: () => 'Examine the boarded door' },
      { id: 'window', pos: new THREE.Vector3(HOUSE.hw + 0.3, 1.9, HOUSE.win.z), r: 2.1, label: (s) => (s.flags.window ? 'Climb in through the window' : 'Force the window open') },
    ],
    refresh(s) {
      zone._doorT = s.flags.mail ? 1 : 0; zone._winT = s.flags.window ? 1 : 0;
      leaf.visible = s.items.leaflet === 'home';
    },
    _doorA: 0, _winA: 0, _doorT: 0, _winT: 0, _d: -1,
    setDusk(d) { zone._d = d; aimSun(d); su.sunPosition.value.copy(SUN); su.turbidity.value = lerp(4.5, 13, d); su.rayleigh.value = lerp(2.1, 3.8, d); su.mieCoefficient.value = lerp(0.012, 0.035, d); zoneInfo.range?.color.setRGB(lerp(1, 0.78, d), lerp(1, 0.58, d), lerp(1, 0.62, d)); sun.color.setRGB(1, lerp(0.86, 0.5, d), lerp(0.68, 0.26, d)); sun.intensity = lerp(7.5, 4.4, d); hemi.intensity = lerp(0.6, 0.34, d);
      fogCol.setRGB(lerp(0.62, 0.5, d), lerp(0.66, 0.43, d), lerp(0.6, 0.44, d)); scene.fog.color.copy(fogCol); scene.environmentIntensity = lerp(0.3, 0.17, d); wind.sunCol.value.setRGB(1, lerp(0.8, 0.5, d), lerp(0.55, 0.25, d));
      Object.assign(zone.env, { exposure: lerp(0.68, 0.6, d), rays: lerp(0.36, 0.55, d), warm: lerp(0.35, 0.8, d) }); },
    update(dt, t, player, s) {
      const d = duskOf(s); if (Math.abs(d - zone._d) > 0.004) zone.setDusk(d);
      life.update(dt, t, player);
      { const cam = gfx.camera.position, dusk = zone._d > 0 ? zone._d : 0;
        for (const s of shafts) { _a.copy(SUN); _p.set(s.x, s.y, s.z).addScaledVector(_a, s.len * 0.5); _c.subVectors(cam, _p); _z.copy(_c).addScaledVector(_a, -_c.dot(_a)); const dz = _z.length(); if (dz < 1e-3) continue; _z.multiplyScalar(1 / dz); _x.crossVectors(_a, _z);
          const e = s.m.matrix.elements; e[0] = _x.x * s.w; e[1] = _x.y * s.w; e[2] = _x.z * s.w; e[4] = _a.x * s.len; e[5] = _a.y * s.len; e[6] = _a.z * s.len; e[8] = _z.x; e[9] = _z.y; e[10] = _z.z; e[12] = _p.x; e[13] = _p.y; e[14] = _p.z; s.m.matrixWorldNeedsUpdate = true;
          // fade when the viewer stands inside one, and let them breathe slowly
          s.m.material.opacity = Math.min(1, 0.95 + 0.2 * dusk) * s.k * (0.75 + 0.25 * Math.sin(t * 0.35 + s.ph)) * Math.min(1, dz / 5); s.m.material.color.setRGB(1.5, 1.28 - 0.4 * dusk, 0.9 - 0.46 * dusk); } }
      wind.time.value = t;
      zone._doorA += (zone._doorT - zone._doorA) * Math.min(1, dt * 5); door.rotation.x = zone._doorA * 1.65;
      zone._winA += (zone._winT - zone._winA) * Math.min(1, dt * 3); lower.position.y = -0.35 + zone._winA * 0.66; dark.visible = true;
      const p = player.pos; sun.target.position.set(Math.round(p.x / 2) * 2, 0, Math.round(p.z / 2) * 2); sun.position.copy(sun.target.position).addScaledVector(SUN, 90);
      wind.sunView.value.copy(SUN).transformDirection(gfx.camera.matrixWorldInverse);
      motes.position.set(p.x, 0, p.z); motes.rotation.y = t * 0.02; motes.position.y = Math.sin(t * 0.3) * 0.2 + terrainH(p.x, p.z);
    },
  };
  return zone;
}
