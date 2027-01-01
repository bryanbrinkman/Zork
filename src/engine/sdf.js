// Signed-distance modelling: marching cubes meshing, smooth blends, and a UV-free triplanar material.
import * as THREE from 'three';
import { edgeTable, triTable } from 'three/addons/objects/MarchingCubes.js';
import { pbr } from './textures.js';

export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const sdEll = (x, y, z, cx, cy, cz, rx, ry, rz) => { const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz; return (Math.hypot(px, py, pz) - 1) * Math.min(rx, ry, rz); };
export const sdCaps = (x, y, z, ax, ay, az, bx, by, bz, ra, rb = ra) => { const dx = bx - ax, dy = by - ay, dz = bz - az, px = x - ax, py = y - ay, pz = z - az; const t = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz))); return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t); };
/** Mesh the zero surface of fn over a box. Negative values are "outside the solid" for caves, so pass inside=true for solid bodies. */
export function meshSDF(fn, min, max, cs) { return marchingCubes(min[0], min[1], min[2], Math.ceil((max[0] - min[0]) / cs), Math.ceil((max[1] - min[1]) / cs), Math.ceil((max[2] - min[2]) / cs), cs, (x, y, z) => -fn(x, y, z)); }

export function marchingCubes(x0, y0, z0, nx, ny, nz, cs, field) {
  const sx = nx + 1, sy = ny + 1, sz = nz + 1, F = new Float32Array(sx * sy * sz);
  for (let k = 0; k < sz; k++) for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) F[(k * sy + j) * sx + i] = field(x0 + i * cs, y0 + j * cs, z0 + k * cs);
  const at = (i, j, k) => F[(Math.min(sz - 1, Math.max(0, k)) * sy + Math.min(sy - 1, Math.max(0, j))) * sx + Math.min(sx - 1, Math.max(0, i))];
  const pos = [], nrm = [];
  const co = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  const ed = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  const vp = new Float32Array(36), vn = new Float32Array(36), val = new Float32Array(8);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let ci = 0;
    for (let c = 0; c < 8; c++) { val[c] = at(i + co[c][0], j + co[c][1], k + co[c][2]); if (val[c] < 0) ci |= 1 << c; }
    const bits = edgeTable[ci]; if (!bits) continue;
    for (let e = 0; e < 12; e++) if (bits & (1 << e)) {
      const a = co[ed[e][0]], b = co[ed[e][1]], va = val[ed[e][0]], vb = val[ed[e][1]], t = va / (va - vb);
      const ax = i + a[0], ay = j + a[1], az = k + a[2], bx = i + b[0], by = j + b[1], bz = k + b[2];
      vp[e * 3] = x0 + (ax + (bx - ax) * t) * cs; vp[e * 3 + 1] = y0 + (ay + (by - ay) * t) * cs; vp[e * 3 + 2] = z0 + (az + (bz - az) * t) * cs;
      const gax = at(ax + 1, ay, az) - at(ax - 1, ay, az), gay = at(ax, ay + 1, az) - at(ax, ay - 1, az), gaz = at(ax, ay, az + 1) - at(ax, ay, az - 1);
      const gbx = at(bx + 1, by, bz) - at(bx - 1, by, bz), gby = at(bx, by + 1, bz) - at(bx, by - 1, bz), gbz = at(bx, by, bz + 1) - at(bx, by, bz - 1);
      let gx = -(gax + (gbx - gax) * t), gy = -(gay + (gby - gay) * t), gz = -(gaz + (gbz - gaz) * t); const l = Math.hypot(gx, gy, gz) || 1;
      vn[e * 3] = gx / l; vn[e * 3 + 1] = gy / l; vn[e * 3 + 2] = gz / l;
    }
    for (let t = ci * 16; triTable[t] !== -1; t += 3) {
      let a = triTable[t] * 3, b = triTable[t + 1] * 3, c = triTable[t + 2] * 3;
      const ux = vp[b] - vp[a], uy = vp[b + 1] - vp[a + 1], uz = vp[b + 2] - vp[a + 2], wx = vp[c] - vp[a], wy = vp[c + 1] - vp[a + 1], wz = vp[c + 2] - vp[a + 2];
      const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx;
      if (fx * vn[a] + fy * vn[a + 1] + fz * vn[a + 2] < 0) { const s = b; b = c; c = s; }
      for (const v of [a, b, c]) { pos.push(vp[v], vp[v + 1], vp[v + 2]); nrm.push(vn[v], vn[v + 1], vn[v + 2]); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  return g;
}


const tcache = new Map();
/** Standard material textured by triplanar projection. space 'world' suits static rock; 'object' sticks to things that move. */
export function triplanar(tex, { color = 0xffffff, scale = 0.42, macro = 0.07, space = 'world', bump = 1.5, rough = 1 } = {}) {
  const key = tex + color + scale + space + bump + rough; if (tcache.has(key)) return tcache.get(key);
  const t = pbr(tex), obj = space === 'object';
  const m = new THREE.MeshStandardMaterial({ map: t.map, roughnessMap: t.roughnessMap, normalMap: t.normalMap, roughness: rough, color });
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 vWp; varying vec3 vWn;\n' + s.vertexShader.replace('#include <begin_vertex>', obj ? '#include <begin_vertex>\n vWp = position; vWn = normalize(objectNormal);' : '#include <begin_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);');
    const sc = scale.toFixed(3), mc = macro.toFixed(3);
    s.fragmentShader = `varying vec3 vWp; varying vec3 vWn;
      vec3 triW() { vec3 w = pow(abs(normalize(vWn)), vec3(4.0)); return w / (w.x + w.y + w.z); }
      vec4 tri(sampler2D t, float sc) { vec3 w = triW(); return texture2D(t, vWp.zy * sc) * w.x + texture2D(t, vWp.xz * sc) * w.y + texture2D(t, vWp.xy * sc) * w.z; }\n` + s.fragmentShader
      .replace('#include <map_fragment>', `vec4 texelColor = tri(map, ${sc}) * (0.6 + 0.8 * tri(map, ${mc}).g); diffuseColor *= texelColor;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness * tri(roughnessMap, ${sc}).g;`)
      .replace('#include <normal_fragment_maps>', `{ vec3 w = triW(); vec3 wn = normalize(vWn); float sc = ${sc};
          vec3 tx = texture2D(normalMap, vWp.zy * sc).xyz * 2.0 - 1.0, ty = texture2D(normalMap, vWp.xz * sc).xyz * 2.0 - 1.0, tz = texture2D(normalMap, vWp.xy * sc).xyz * 2.0 - 1.0;
          tx = vec3(tx.xy * ${bump.toFixed(2)} + wn.zy, abs(tx.z) * wn.x); ty = vec3(ty.xy * ${bump.toFixed(2)} + wn.xz, abs(ty.z) * wn.y); tz = vec3(tz.xy * ${bump.toFixed(2)} + wn.xy, abs(tz.z) * wn.z);
          vec3 n = normalize(tx.zyx * w.x + ty.xzy * w.y + tz.xyz * w.z); normal = normalize((${obj ? 'normalMatrix * n' : '(viewMatrix * vec4(n, 0.0)).xyz'})); }`);
  };
  tcache.set(key, m); return m;
}
