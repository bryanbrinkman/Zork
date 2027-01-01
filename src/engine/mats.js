// Shared physically based materials + small geometry helpers with world-scaled UVs.
import * as THREE from 'three';
import { pbr, glassTex, macroTex } from './textures.js';

const mcache = new Map();
/** Material from a procedural PBR set. tile = metres covered by one texture tile. */
export function M(name, opt = {}) {
  const key = name + JSON.stringify(opt);
  if (mcache.has(key)) return mcache.get(key);
  const { color = 0xffffff, rough = 1, metal = 0, ns = 1, size = 512, macro = 0, peel = 0, ...rest } = opt;
  const set = pbr(name, size);
  const m = new THREE.MeshStandardMaterial({
    map: set.map, normalMap: set.normalMap, roughnessMap: set.roughnessMap,
    color, roughness: rough, metalness: metal, normalScale: new THREE.Vector2(ns, ns), ...rest,
  });
  if (macro) addMacro(m, macro, peel);
  mcache.set(key, m);
  return m;
}
/** Break up visible tiling: modulate albedo by low-frequency world-space noise. */
export function addMacro(m, amt = 0.5, peel = 0) {
  m.onBeforeCompile = (s) => {
    s.uniforms.tMacro = { value: macroTex() };
    s.vertexShader = 'varying vec3 vMacroP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMacroP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = 'uniform sampler2D tMacro; varying vec3 vMacroP;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float mc = texture2D(tMacro, vMacroP.xz * 0.09 + vMacroP.y * vec2(0.11, 0.06)).r * texture2D(tMacro, vMacroP.xy * 0.023 + vMacroP.zz * 0.031).r * 4.0;
      diffuseColor.rgb *= mix(1.0, 0.45 + 0.75 * clamp(mc, 0.0, 1.4), ${amt.toFixed(2)});
      ${peel ? `{ vec2 wq = vec2(vMacroP.x + vMacroP.z, vMacroP.y);
        float pk = texture2D(tMacro, wq * 0.21).r * 0.62 + texture2D(tMacro, wq * vec2(0.9, 2.6)).r * 0.5 + texture2D(tMacro, wq * vec2(2.3, 9.0)).r * 0.14;
        float pl = smoothstep(${(0.762 - peel * 0.05).toFixed(3)}, ${(0.79 - peel * 0.05).toFixed(3)}, pk);
        vec3 bare = vec3(0.37, 0.34, 0.30) * (0.6 + 0.8 * texture2D(tMacro, wq * vec2(1.3, 22.0)).r);
        diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.25 * smoothstep(0.66, 0.745, pk)), bare, pl); }` : ''}`);
  };
  return m;
}
export function plain(color, rough = 0.6, metal = 0, extra = {}) {
  const key = 'plain' + color + rough + metal + JSON.stringify(extra);
  if (!mcache.has(key)) mcache.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }));
  return mcache.get(key);
}
export const mats = {
  get siding() { return M('clapboard', { macro: 0.9, color: 0xe6e1d2, peel: 1 }); },
  get floor() { return M('floorPlanks', { macro: 0.5 }); },
  get wood() { return M('darkWood'); },
  get paleWood() { return M('darkWood', { color: 0xd8c2a0 }); },
  get beam() { return M('beam'); },
  get boards() { return M('weathered', { macro: 0.6, color: 0x8f897c }); },
  get door() { return M('painted', { color: 0x6f7d6c, macro: 0.5 }); },
  get plaster() { return M('plaster', { macro: 0.5 }); },
  get wallpaper() { return M('wallpaper', { macro: 0.55 }); },
  get stone() { return M('stone', { macro: 0.4 }); },
  get brick() { return M('brick'); },
  get shingles() { return M('shingles', { macro: 0.5 }); },
  get trim() { return M('painted', { color: 0xe6e2d4, macro: 0.4 }); },
  get iron() { return M('metal', { color: 0x30302e, metal: 0.85, rough: 1 }); },
  get steel() { return M('metal', { color: 0xaab0b4, metal: 1, rough: 0.55 }); },
  get brass() { return M('metal', { color: 0xb08a3c, metal: 1, rough: 0.6 }); },
  get cloth() { return M('cloth', { color: 0x6b5a3e }); },
  get glass() {
    return plain(0xffffff, 0.25, 0, { map: glassTex(), transparent: true, opacity: 1, depthWrite: false, envMapIntensity: 1.5 });
  },
};

/** Box with UVs scaled to real dimensions so textures keep a constant texel density. */
export function boxGeo(w, h, d, tile = 1.2, rot = false, off = null) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  let ox = Math.abs(Math.sin(w * 12.9898 + h * 78.233 + d * 37.719) * 43758.5453) % 1, oy = (ox * 7.31) % 1; if (off) { ox = off[0]; oy = off[1]; }
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i; let u = uv.getX(k) * dims[f][0] / tile, v = uv.getY(k) * dims[f][1] / tile;
    if (rot) [u, v] = [v, u];
    uv.setXY(k, u + ox, v + oy);
  }
  return g;
}
export function box(parent, x, y, z, w, h, d, mat, o = {}) {
  const m = new THREE.Mesh(boxGeo(w, h, d, o.tile ?? 1.2, o.rot, o.off), mat);
  m.position.set(x, y, z); m.castShadow = o.cast ?? true; m.receiveShadow = true;
  if (o.ry) m.rotation.y = o.ry; if (o.rx) m.rotation.x = o.rx; if (o.rz) m.rotation.z = o.rz;
  parent.add(m); return m;
}
export function cyl(parent, x, y, z, r1, r2, h, mat, seg = 16, o = {}) {
  const g = new THREE.CylinderGeometry(r1, r2, h, seg, 1, o.open ?? false);
  const uv = g.attributes.uv; const s = (o.tile ?? 1);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(6.283 * Math.max(r1, r2) / s)), uv.getY(i) * h / s);
  const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = o.cast ?? true; m.receiveShadow = true; parent.add(m); return m;
}
export function sph(parent, x, y, z, r, mat, sx = 1, sy = 1, sz = 1, seg = 16) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.66 | 0)), mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
export function grp(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
export function plane(parent, x, y, z, w, h, mat, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z);
  if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz;
  m.castShadow = o.cast ?? false; m.receiveShadow = o.recv ?? false; parent.add(m); return m;
}
/** Wall along X (dir='x') or Z with rectangular openings [{a,b,y0,y1}] measured along the wall. */
export function wall(parent, dir, fixed, from, to, y0, y1, thick, mat, openings = [], o = {}) {
  const segs = []; const ops = [...openings].sort((p, q) => p.a - q.a); let cur = from;
  const put = (a, b, ya, yb) => { if (b - a < 0.01 || yb - ya < 0.01) return; segs.push([a, b, ya, yb]); };
  for (const op of ops) { put(cur, op.a, y0, y1); put(op.a, op.b, y0, op.y0); put(op.a, op.b, op.y1, y1); cur = op.b; }
  put(cur, to, y0, y1);
  for (const [a, b, ya, yb] of segs) {
    const len = b - a, mid = (a + b) / 2, h = yb - ya, cy = (ya + yb) / 2;
    const oo = { ...o, off: [a / (o.tile ?? 1.2), ya / (o.tile ?? 1.2)] };
    if (dir === 'x') box(parent, mid, cy, fixed, len, h, thick, mat, oo); else box(parent, fixed, cy, mid, thick, h, len, mat, oo);
  }
}
