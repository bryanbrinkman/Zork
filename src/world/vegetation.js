// Procedural trees, grass, ferns and rocks. Trees are generated once per variant and instanced.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, fbm3 } from '../engine/noise.js';
import { leafTex } from '../engine/textures.js';
import { M } from '../engine/mats.js';

export const wind = { time: { value: 0 }, sunView: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(1, 0.8, 0.55) } };

/** Tapered tube through a list of points. */
export function tube(pts, radii, radial = 7, vScale = 0.5) {
  const pos = [], nrm = [], uv = [], idx = [];
  const up = new THREE.Vector3(0, 1, 0), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  let prevA = null, len = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(pts.length - 1, i + 1)];
    t.subVectors(p1, p0).normalize();
    if (prevA) a.copy(prevA).addScaledVector(t, -prevA.dot(t)).normalize();
    else { a.crossVectors(Math.abs(t.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : up, t).normalize(); }
    b.crossVectors(t, a).normalize(); prevA = a.clone();
    if (i) len += p.distanceTo(pts[i - 1]);
    for (let j = 0; j <= radial; j++) {
      const ang = j / radial * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
      const nx = a.x * c + b.x * s, ny = a.y * c + b.y * s, nz = a.z * c + b.z * s;
      pos.push(p.x + nx * radii[i], p.y + ny * radii[i], p.z + nz * radii[i]); nrm.push(nx, ny, nz);
      uv.push(j / radial * Math.max(1, Math.round(radii[0] * 6)), len * vScale);
    }
  }
  const row = radial + 1;
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < radial; j++) {
    const k = i * row + j; idx.push(k, k + 1, k + row, k + 1, k + row + 1, k + row);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

function cardsGeo(cards) {
  // cards: {p:Vector3, s:number, q:Quaternion, n:Vector3}
  const pos = [], nrm = [], uv = [], idx = []; const v = new THREE.Vector3();
  const corners = [[-0.5, -0.5, 0, 0], [0.5, -0.5, 1, 0], [0.5, 0.5, 1, 1], [-0.5, 0.5, 0, 1]];
  cards.forEach((c, i) => {
    for (const [x, y, u, w] of corners) {
      v.set(x * c.s, (y + (c.oy ?? 0)) * (c.sy ?? c.s), 0).applyQuaternion(c.q).add(c.p);
      pos.push(v.x, v.y, v.z); nrm.push(c.n.x, c.n.y, c.n.z); uv.push(u, w);
    }
    const k = i * 4; idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
const randQ = (R) => new THREE.Quaternion().setFromEuler(new THREE.Euler(R.range(-1.2, 1.2), R() * 6.283, R.range(-0.6, 0.6)));

export function broadleafTree(seed, H = 14, opt = {}) {
  const R = rng(seed), wood = [], cards = [];
  const leafDensity = opt.leaf ?? 1;
  const branch = (start, dir, len, rad, depth) => {
    const n = depth === 0 ? 6 : 4, pts = [start.clone()], radii = [rad * (depth === 0 ? 1.7 : 1)];
    const d = dir.clone().normalize(), p = start.clone();
    for (let i = 1; i <= n; i++) {
      d.x += R.range(-0.16, 0.16); d.z += R.range(-0.16, 0.16); d.y += depth === 0 ? 0 : 0.07; d.normalize();
      p.addScaledVector(d, len / n); pts.push(p.clone());
      radii.push(rad * (1 - 0.55 * i / n) * (depth === 0 && i === 1 ? 1.12 : 1));
    }
    wood.push(tube(pts, radii, depth === 0 ? 10 : depth === 1 ? 7 : 5, 0.35));
    const end = pts[n], endR = radii[n];
    if (depth < 3) {
      const kids = depth === 0 ? R.int(3, 4) : R.int(2, 3);
      for (let k = 0; k < kids; k++) {
        const at = depth === 0 ? pts[n - (k % 2)] : pts[R.int(2, n)];
        const az = R() * 6.283, tilt = depth === 0 ? R.range(0.5, 1.0) : R.range(0.45, 1.05);
        const nd = new THREE.Vector3(Math.cos(az) * Math.sin(tilt), Math.cos(tilt), Math.sin(az) * Math.sin(tilt)).add(d.clone().multiplyScalar(0.55)).normalize();
        branch(at, nd, len * R.range(0.58, 0.76), endR * R.range(0.7, 0.9), depth + 1);
      }
      if (depth === 0) branch(end, d, len * 0.6, endR * 0.9, 1);
    }
    if (depth >= 2) {
      const c = Math.round((depth === 3 ? 7 : 3) * leafDensity);
      for (let i = 0; i < c; i++) {
        const at = pts[R.int(Math.max(1, n - 2), n)].clone().add(new THREE.Vector3(R.range(-1, 1), R.range(-0.5, 0.9), R.range(-1, 1)).multiplyScalar(depth === 3 ? 1.1 : 0.7));
        cards.push({ p: at, s: R.range(1.5, 2.5), q: randQ(R), n: new THREE.Vector3() });
      }
    }
  };
  const lean = new THREE.Vector3(R.range(-0.08, 0.08), 1, R.range(-0.08, 0.08));
  branch(new THREE.Vector3(0, -0.4, 0), lean, H * R.range(0.36, 0.5), H * 0.028, 0);
  // root flare
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + R.range(-0.3, 0.3), r = H * 0.075; wood.push(tube([new THREE.Vector3(Math.cos(a) * r, -0.3, Math.sin(a) * r), new THREE.Vector3(Math.cos(a) * r * 0.45, 0.25, Math.sin(a) * r * 0.45), new THREE.Vector3(0, 1.2, 0)], [H * 0.006, H * 0.014, H * 0.01], 5, 0.35)); }
  // spherical-ish normals for soft canopy shading
  const c = new THREE.Vector3(); cards.forEach((k) => c.add(k.p)); c.multiplyScalar(1 / Math.max(1, cards.length)); c.y -= H * 0.12;
  cards.forEach((k) => k.n.subVectors(k.p, c).normalize().lerp(new THREE.Vector3(0, 1, 0), 0.25).normalize());
  return { wood: mergeGeometries(wood), leaves: cardsGeo(cards), height: H };
}

export function coniferTree(seed, H = 22) {
  const R = rng(seed), wood = [], cards = [];
  const pts = [], radii = [], n = 8, r0 = H * 0.017;
  for (let i = 0; i <= n; i++) { pts.push(new THREE.Vector3(R.range(-0.05, 0.05) * i, -0.4 + (H + 0.4) * i / n, R.range(-0.05, 0.05) * i)); radii.push(r0 * (1 - 0.92 * i / n) * (i === 0 ? 1.6 : 1)); }
  wood.push(tube(pts, radii, 9, 0.35));
  const start = H * R.range(0.22, 0.32);
  for (let y = start; y < H * 0.97; y += R.range(0.75, 1.1)) {
    const t = (y - start) / (H - start), L = (1 - t) * H * 0.2 + 0.5, k = R.int(4, 6), a0 = R() * 6.283;
    for (let j = 0; j < k; j++) {
      const a = a0 + j / k * 6.283 + R.range(-0.3, 0.3), dx = Math.cos(a), dz = Math.sin(a), droop = R.range(0.15, 0.4);
      const p0 = new THREE.Vector3(0, y, 0), p1 = new THREE.Vector3(dx * L * 0.5, y - L * droop * 0.3, dz * L * 0.5), p2 = new THREE.Vector3(dx * L, y - L * droop, dz * L);
      wood.push(tube([p0, p1, p2], [0.05 * (1 - t) + 0.015, 0.03 * (1 - t) + 0.01, 0.008], 4, 0.4));
      // hanging needle sprays along the limb: card's top edge follows the branch
      const yaw = Math.atan2(-dz, dx);
      for (let s = 0; s < 2; s++) {
        const f = 0.45 + s * 0.5, c = p0.clone().lerp(p2, f), w = L * 0.75;
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(R.range(-0.25, 0.25), yaw + R.range(-0.3, 0.3), 0, 'YXZ'));
        cards.push({ p: c, s: w, sy: R.range(1.3, 1.9), oy: -0.42, q, n: new THREE.Vector3(dx * 0.5, 0.8, dz * 0.5).normalize() });
      }
      const qh = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + droop * 0.5, yaw + Math.PI / 2, 0, 'YXZ'));
      cards.push({ p: p0.clone().lerp(p2, 0.6), s: L * 0.9, sy: L * 1.1, q: qh, n: new THREE.Vector3(dx * 0.3, 0.95, dz * 0.3).normalize() });
    }
  }
  cards.push({ p: new THREE.Vector3(0, H + 0.2, 0), s: 1.2, sy: 2.2, oy: -0.4, q: new THREE.Quaternion(), n: new THREE.Vector3(0, 1, 0) });
  return { wood: mergeGeometries(wood), leaves: cardsGeo(cards), height: H };
}

const foliageCache = new Map();
/** Alpha-tested foliage material with wind sway and cheap back-lit translucency. */
export function foliageMat(kind, { sway = 0.05, translucency = 0.55, color = 0xffffff, heightSway = false, a2c = true, map = null, alphaTest = 0.42 } = {}) {
  const key = kind + sway + translucency + color + heightSway + (map ? map.uuid : '');
  if (foliageCache.has(key)) return foliageCache.get(key);
  const tex = map || leafTex(kind);
  const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest, side: THREE.DoubleSide, roughness: 0.82, color, alphaToCoverage: a2c });
  const inject = (shader) => {
    shader.uniforms.uTime = wind.time;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 wp0 = (instanceMatrix * vec4(position, 1.0)).xyz;
      #else
        vec3 wp0 = position;
      #endif
      float ph = wp0.x * 0.35 + wp0.z * 0.27;
      float amt = ${heightSway ? 'uv.y * uv.y' : '(0.4 + 0.02 * position.y)'} * ${sway.toFixed(3)};
      transformed.x += (sin(uTime * 1.3 + ph) + 0.5 * sin(uTime * 2.9 + ph * 2.3)) * amt;
      transformed.z += (cos(uTime * 1.1 + ph * 1.2) + 0.5 * sin(uTime * 3.3 + ph * 1.7)) * amt * 0.8;`);
  };
  m.onBeforeCompile = (shader) => {
    inject(shader);
    shader.uniforms.uSunView = wind.sunView; shader.uniforms.uSunCol = wind.sunCol;
    shader.fragmentShader = 'uniform vec3 uSunView; uniform vec3 uSunCol;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float bl = pow(max(dot(normalize(-vViewPosition), uSunView), 0.0), 3.0);
      totalEmissiveRadiance += diffuseColor.rgb * uSunCol * bl * ${translucency.toFixed(2)};`);
  };
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest, side: THREE.DoubleSide });
  dm.onBeforeCompile = inject;
  m.userData.depth = dm;
  foliageCache.set(key, m);
  return m;
}

/** Place many copies of a generated tree. list: [{x,y,z,s,ry,tint}] */
export function instanceTrees(parent, tree, list, barkMat, leafMat) {
  if (tree.bark) barkMat = tree.bark; if (tree.leaf) leafMat = tree.leaf;
  if (!list.length) return;
  if (list.length > 24 && !list._chunk) { const cells = new Map(); for (const t of list) { const k = Math.floor(t.x / 44) + ',' + Math.floor(t.z / 44); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(t); } for (const c of cells.values()) { c._chunk = true; instanceTrees(parent, tree, c, barkMat, leafMat); } return; }
  const w = new THREE.InstancedMesh(tree.wood, barkMat, list.length), l = new THREE.InstancedMesh(tree.leaves, leafMat, list.length);
  const o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((t, i) => {
    o.position.set(t.x, t.y, t.z); o.rotation.set(0, t.ry, 0); o.scale.setScalar(t.s); o.updateMatrix();
    w.setMatrixAt(i, o.matrix); l.setMatrixAt(i, o.matrix);
    l.setColorAt(i, c.setHSL(0.24 + t.tint * 0.06, 0.25, 0.62 + t.tint * 0.25));
  });
  w.castShadow = w.receiveShadow = true; l.castShadow = true; l.receiveShadow = true;
  l.customDepthMaterial = leafMat.userData.depth; l.userData.noAO = true;
  if (list._chunk) { w.computeBoundingSphere(); l.computeBoundingSphere(); w.boundingSphere.radius += 2; l.boundingSphere.radius += 2; } else w.frustumCulled = l.frustumCulled = false;
  parent.add(w, l);
}

/** Crossed alpha cards (grass tufts, ferns). */
export function crossCards(n = 2, w = 1, h = 1, tilt = 0) {
  const cards = [];
  for (let i = 0; i < n; i++) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, i / n * Math.PI, 0, 'YXZ'));
    cards.push({ p: new THREE.Vector3(0, 0, 0), s: w, sy: h, oy: 0.5, q, n: new THREE.Vector3(0, 1, 0) });
  }
  return cardsGeo(cards);
}
export function fernGeo() {
  const cards = [];
  for (let i = 0; i < 5; i++) {
    const yaw = i / 5 * 6.283, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.75, yaw, 0, 'YXZ'));
    cards.push({ p: new THREE.Vector3(0, 0, 0), s: 1, sy: 1, oy: 0.5, q, n: new THREE.Vector3(Math.sin(yaw) * 0.4, 0.9, Math.cos(yaw) * 0.4).normalize() });
  }
  return cardsGeo(cards);
}
export function bushGeo(seed) {
  const R = rng(seed), cards = [];
  for (let i = 0; i < 16; i++) {
    const p = new THREE.Vector3(R.range(-1, 1), R.range(0.1, 1.2), R.range(-1, 1)).multiplyScalar(0.55);
    cards.push({ p, s: R.range(0.8, 1.2), q: randQ(R), n: p.clone().setY(p.y + 0.4).normalize() });
  }
  return cardsGeo(cards);
}

export function rockGeo(seed, detail = 3) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const n = v.clone().normalize();
    const d = 0.62 + 0.75 * fbm3(n.x * 1.3 + seed, n.y * 1.3, n.z * 1.3, 4, seed);
    v.copy(n).multiplyScalar(d); v.y = Math.max(v.y * 0.75, -0.35); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 2);
  return g;
}
export function scatter(parent, geo, mat, list, { cast = true, noAO = false, depthMat = null } = {}) {
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((t, i) => {
    o.position.set(t.x, t.y, t.z); o.rotation.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0);
    if (t.sx) o.scale.set(t.sx, t.sy, t.sz); else o.scale.setScalar(t.s ?? 1);
    o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    if (t.col) m.setColorAt(i, c.setRGB(t.col[0], t.col[1], t.col[2]));
  });
  m.castShadow = cast; m.receiveShadow = true; if (noAO) m.userData.noAO = true; if (depthMat) m.customDepthMaterial = depthMat;
  m.computeBoundingSphere(); parent.add(m); return m;
}
export const barkMat = () => M('bark');

/** Trees from the EZ-Tree library (MIT), trimmed for instancing and rescaled to a target height in metres. */
export function ezTree(Tree, preset, H, seed, trim = {}) {
  const t = new Tree(); t.loadPreset(preset); const o = t.options; o.seed = seed;
  const ch = o.branch.children; for (const k in ch) ch[k] = Math.max(2, Math.round(ch[k] * (trim.children ?? 0.62)));
  const sg = o.branch.segments; for (const k in sg) sg[k] = Math.max(3, Math.round(sg[k] * 0.7));
  const sc = o.branch.sections; for (const k in sc) sc[k] = Math.max(3, Math.round(sc[k] * 0.7));
  o.leaves.count = Math.max(3, Math.round(o.leaves.count * (trim.leaves ?? 0.45))); o.leaves.size *= trim.size ?? 1.45;
  t.generate();
  const wood = t.branchesMesh.geometry, leaves = t.leavesMesh.geometry; wood.computeBoundingBox(); leaves.computeBoundingBox();
  const top = Math.max(wood.boundingBox.max.y, leaves.boundingBox.max.y), s = H / top;
  for (const g of [wood, leaves]) { g.scale(s, s, s); g.translate(0, -0.25, 0); }
  // soften leaf shading: blend each normal toward the direction out of the crown
  const p = leaves.attributes.position, n = leaves.attributes.normal, c = new THREE.Vector3(0, H * 0.62, 0), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).sub(c).normalize(); v.y += 0.35; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  const bm = t.branchesMesh.material, lm = t.leavesMesh.material;
  const bark = new THREE.MeshStandardMaterial({ map: bm.map, normalMap: bm.normalMap, roughness: 1, color: 0xb9b2a6 });
  const leaf = foliageMat('ez-' + preset, { map: lm.map, alphaTest: 0.5, sway: trim.sway ?? 0.06, translucency: trim.translucency ?? 0.5, color: trim.color ?? 0xdfe6cf });
  return { wood, leaves, height: H, bark, leaf, tris: (wood.index.count + leaves.index.count) / 3 };
}
