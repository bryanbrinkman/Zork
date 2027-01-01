// Underground: cellar, troll room, gallery and studio, carved from a signed-distance field
// and meshed with marching cubes so the rock is continuous and irregular rather than boxy.
import * as THREE from 'three';
import { marchingCubes, triplanar } from '../engine/sdf.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm3, fbm2, rng, clamp, smooth } from '../engine/noise.js';
import { pbr, canvasTex } from '../engine/textures.js';
import { mats, plain, box, cyl, grp, plane, M, sph, wall } from '../engine/mats.js';
import { interiorEnv } from './interior.js';
import * as props from './props.js';
import { buildTroll } from './troll.js';
import { dressCellar } from './cellar.js';

const sdBox = (x, y, z, cx, cy, cz, hx, hy, hz, r) => { const qx = Math.abs(x - cx) - hx + r, qy = Math.abs(y - cy) - hy + r, qz = Math.abs(z - cz) - hz + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; };
const sdCap = (x, y, z, a, b, r) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2]; const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - r; };

export const CAVE = {
  cellar: { c: [0, 0], h: [4.6, 3.4], H: 3.3 }, troll: { c: [0, -16.5], h: [5.4, 4.6], H: 4.8 },
  // the gallery lies south-east of the cellar and is entered from the west; the studio opens off its north wall
  gallery: { c: [10, 13], h: [4.6, 3.6], H: 3.5 }, studio: { c: [10, 5.4], h: [3.1, 3.1], H: 3.3 },
};
const { cellar: CE, troll: TR, gallery: GA, studio: ST } = CAVE;
function built(x, y, z) { // distance to the built (un-noised) rooms; <0 inside
  return Math.min(sdBox(x, y, z, GA.c[0], GA.H / 2, GA.c[1], GA.h[0], GA.H / 2, GA.h[1], 0.05), sdBox(x, y, z, ST.c[0], ST.H / 2, ST.c[1], ST.h[0], ST.H / 2, ST.h[1], 0.05));
}
function airRaw(x, y, z) {
  let d = sdBox(x, y, z, CE.c[0], CE.H / 2 - 0.3, CE.c[1], CE.h[0], CE.H / 2 + 0.3, CE.h[1], 1.0);
  d = Math.min(d, sdBox(x, y, z, TR.c[0], TR.H / 2 - 0.3, TR.c[1], TR.h[0], TR.H / 2 + 0.3, TR.h[1], 2.2));
  d = Math.min(d, sdBox(x, y, z, -3.55, 4.4, -0.5, 0.75, 2.6, 1.7, 0.2));                        // stairwell up to the trapdoor
  d = Math.min(d, sdCap(x, y, z, [0.4, 1.15, -3], [0, 1.3, -12.2], 1.45));                        // north passage
  d = Math.min(d, sdCap(x, y, z, [1.6, 1.15, 3], [2.0, 1.05, 8.6], 1.4), sdCap(x, y, z, [2.0, 1.05, 8.6], [3.4, 1.1, 12.4], 1.4), sdCap(x, y, z, [3.4, 1.1, 12.4], [5.9, 1.15, 13], 1.35)); // south crawlway, bending east
  d = Math.min(d, sdCap(x, y, z, [5, 1.4, -16.5], [11.5, 1.3, -18], 1.5), sdCap(x, y, z, [-5, 1.4, -16.5], [-10.5, 1.2, -14.5], 1.5)); // onward passages
  d = Math.min(d, sdCap(x, y, z, [10, 1.15, 8.1], [10, 1.15, 9.8], 1.25));                   // gallery -> studio
  d = Math.min(d, sdCap(x, y, z, [ST.c[0], 0.6, ST.c[1] - ST.h[1] - 0.2], [ST.c[0], 9, ST.c[1] - ST.h[1] - 0.45], 0.5)); // chimney flue
  // the built rooms are real cavities too; without this the tunnel ends bulged, unseen, into them and cast round shadows
  return Math.min(d, built(x, y, z));
}
/** Signed field: negative = open air. */
export function field(x, y, z) {
  const a = airRaw(x, y, z);
  if (a > 1.6) return a - 0.6;
  const b = built(x, y, z), amp = smooth(0.0, 1.6, b);
  let d = a;
  if (amp > 0) d += ((fbm3(x * 0.42, y * 0.55, z * 0.42, 4, 3) - 0.5) * 1.9 + (fbm3(x * 1.6, y * 1.6, z * 1.6, 3, 9) - 0.5) * 0.4) * amp;
  const fy = amp > 0 ? (fbm2(x * 0.35, z * 0.35, 3, 5) - 0.5) * 0.3 * amp : 0;
  return Math.max(d, fy - y);
}
export const floorY = (x, z) => { const amp = smooth(0.0, 1.6, built(x, 1, z)); return amp > 0 ? (fbm2(x * 0.35, z * 0.35, 3, 5) - 0.5) * 0.3 * amp : 0; };

export const rockMaterial = () => triplanar('rock', { color: 0xb0a89c });

const splatTex = () => canvasTex(512, 512, (x, W, H) => {
  const R = rng(19); x.clearRect(0, 0, W, H);
  const cols = ['#7c2f28', '#2f4d6b', '#c9a23c', '#d8d2c0', '#3f6b46', '#1b1a1c'];
  for (let i = 0; i < 90; i++) { x.fillStyle = R.pick(cols); x.globalAlpha = R.range(0.35, 0.9); const px = R() * W, py = R() * H, r = R.range(2, 22); x.beginPath(); x.ellipse(px, py, r, r * R.range(0.5, 1), R() * 3, 0, 6.3); x.fill(); for (let k = 0; k < 6; k++) { x.beginPath(); x.arc(px + R.range(-r * 3, r * 3), py + R.range(-r * 3, r * 3), R.range(0.5, 3), 0, 6.3); x.fill(); } }
});

export function buildCave(gfx) {
  const scene = new THREE.Scene(), R = rng(808), solids = [], circles = [];
  scene.background = new THREE.Color(0x000000); scene.fog = new THREE.FogExp2(0x020203, 0.055);
  scene.environment = interiorEnv(gfx.renderer); scene.environmentIntensity = 0.012;
  scene.add(new THREE.HemisphereLight(0x30404c, 0x0a0806, 0.05));
  const rock = rockMaterial();
  const cs = gfx.qName === 'low' ? 0.36 : 0.28, X0 = -13, Y0 = -1.2, Z0 = -23.5, X1 = 18, Y1 = 8.4, Z1 = 20.5;
  const mesh = new THREE.Mesh(marchingCubes(X0, Y0, Z0, Math.ceil((X1 - X0) / cs), Math.ceil((Y1 - Y0) / cs), Math.ceil((Z1 - Z0) / cs), cs, field), rock);
  mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
  const solid = (x, z, w, d) => solids.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]);

  // stalactites / stalagmites in the natural chambers
  const spikes = [];
  for (let i = 0; i < 90; i++) {
    const inTroll = R() < 0.6, c = inTroll ? TR : CE, x = c.c[0] + R.range(-1, 1) * c.h[0], z = c.c[1] + R.range(-1, 1) * c.h[1];
    if (field(x, 1.4, z) > -0.3) continue;
    let y = 1.5; while (y < 7 && field(x, y, z) < 0) y += 0.1;
    if (y > 6 || Math.abs(x + 3.55) < 1.2 && z < 1.4 && !inTroll) continue;
    const L = R.range(0.25, 1.1), r = L * R.range(0.1, 0.2), g = new THREE.ConeGeometry(r, L, 7, 3); g.deleteAttribute('uv'); g.rotateX(Math.PI); g.translate(x, y - L / 2 + 0.08, z); spikes.push(g);
    if (R() < 0.3) { const fy = floorY(x, z), l2 = L * 0.5, g2 = new THREE.ConeGeometry(r * 1.3, l2, 7, 2); g2.deleteAttribute('uv'); g2.translate(x, fy + l2 / 2 - 0.05, z); spikes.push(g2); circles.push([x, z, r * 1.3]); }
  }
  if (spikes.length) { const sm = new THREE.Mesh(mergeGeometries(spikes), rock); sm.castShadow = sm.receiveShadow = true; scene.add(sm); }
  // puddles
  const water = new THREE.MeshPhysicalMaterial({ color: 0x050607, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.82, envMapIntensity: 30, clearcoat: 1 });
  for (const [x, z, r] of [[2.2, 1.2, 1.3], [0.4, -8, 0.9], [-2.5, -18.5, 1.8], [3.2, -14.2, 1.1]]) { const p = new THREE.Mesh(new THREE.CircleGeometry(r, 28), water); p.rotation.x = -Math.PI / 2; p.position.set(x, floorY(x, z) - 0.035, z); p.scale.set(1, R.range(0.6, 0.9), 1); p.rotation.z = R() * 3; p.receiveShadow = true; scene.add(p); }
  // faintly luminous fungus so the dark is never featureless
  const fungM = new THREE.MeshStandardMaterial({ color: 0x18302c, emissive: 0x3fd6b0, emissiveIntensity: 0.55, roughness: 0.6 });
  const fungi = [];
  for (let i = 0; i < 46; i++) {
    const x = R.range(X0 + 2, X1 - 2), z = R.range(Z0 + 2, 11), y = R.range(0.1, 2.2);
    if (field(x, y, z) > -0.05 || built(x, y, z) < 1) continue;
    let px = x, d = R() < 0.5 ? 1 : -1, n = 0; while (field(px, y, z) < 0 && n++ < 60) px += d * 0.08; if (n >= 60) continue;
    for (let k = 0; k < 7; k++) { const g = new THREE.SphereGeometry(R.range(0.02, 0.055), 8, 5, 0, 6.3, 0, 1.6); g.scale(1, 0.5, 1); g.translate(px - d * 0.06 + R.range(-0.1, 0.1), y + R.range(-0.2, 0.2), z + R.range(-0.25, 0.25)); fungi.push(g); }
    const s = props.glowSprite(0x2fae90, 0.9); s.material.opacity = 0.16; s.position.set(px - d * 0.15, y, z); scene.add(s);
  }
  if (fungi.length) scene.add(new THREE.Mesh(mergeGeometries(fungi), fungM));

  // ---- cellar dressing: stair flight, posts, shelves, casks ----
  const stairs = grp(scene, -3.55, 0, 0);
  for (let i = 0; i < 15; i++) { const z = 2.15 - i * 0.26, y = 0.24 + i * 0.245; box(stairs, 0, y, z, 1.05, 0.045, 0.3, mats.beam, { tile: 0.8 }); }
  for (const s of [-1, 1]) { const st = box(stairs, s * 0.55, 1.95, 0.33, 0.06, 0.24, 5.3, mats.beam, { tile: 0.8 }); st.rotation.x = Math.atan2(0.245, 0.26); for (const z of [2.2, 0.6, -1.0]) box(stairs, s * 0.55, (0.24 + (2.15 - z) / 0.26 * 0.245) / 2, z, 0.09, 0.24 + (2.15 - z) / 0.26 * 0.245, 0.09, mats.beam, { rot: true, tile: 0.8 }); }
  const hr = box(stairs, 0.55, 2.9, 0.33, 0.04, 0.05, 5.3, mats.beam, { tile: 0.8 }); hr.rotation.x = Math.atan2(0.245, 0.26);
  solid(-3.55, 0.3, 1.3, 4.0);
  for (const [x, z] of [[2.8, -2.4], [2.9, 2.5]]) { box(scene, x, 1.6, z, 0.2, 3.4, 0.2, mats.beam, { rot: true, tile: 0.8 }); circles.push([x, z, 0.16]); }
  box(scene, 2.85, 2.7, 0.05, 0.2, 0.2, 5.3, mats.beam, { tile: 0.8, rot: true });
  const cellarFx = dressCellar(scene, { solid, circles, floorY });
  const staveGeo = (() => { const g = new THREE.LatheGeometry([[0.26, 0], [0.3, 0.12], [0.335, 0.28], [0.35, 0.45], [0.335, 0.62], [0.3, 0.78], [0.26, 0.9]].map(([r, y]) => new THREE.Vector2(r, y)), 16).toNonIndexed(); g.computeVertexNormals(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 0.9); return g; })();
  const cask = (x, z, ry, lay) => { const c = grp(scene, x, floorY(x, z), z), wood = M('darkWood', { color: 0xb8a48c }), headM = M('darkWood', { color: 0x9c8a74 });
    const b = new THREE.Mesh(staveGeo, wood); b.castShadow = b.receiveShadow = true; c.add(b);            // faceted: each flat is a stave
    for (const y of [0.07, 0.2, 0.36, 0.54, 0.7, 0.83]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.262 + 0.09 * Math.sin(y / 0.9 * Math.PI), 0.011, 5, 24), mats.iron); h.rotation.x = Math.PI / 2; h.position.y = y; h.scale.z = 1.6; c.add(h); }
    for (const y of [0.035, 0.865]) { cyl(c, 0, y, 0, 0.245, 0.245, 0.02, headM, 16); const cz = cyl(c, 0, y + (y < 0.4 ? -0.012 : 0.012), 0, 0.26, 0.26, 0.012, wood, 16, { open: true }); }
    const bung = cyl(c, 0.345, 0.45, 0, 0.03, 0.035, 0.04, M('darkWood', { color: 0x6a5a48 }), 8); bung.rotation.z = Math.PI / 2;
    const tap = grp(c, 0, 0.885, 0.16); cyl(tap, 0, 0.03, 0, 0.012, 0.014, 0.06, mats.brass, 8); box(tap, 0, 0.065, 0, 0.05, 0.008, 0.014, mats.brass, { cast: false });
    if (lay) { c.rotation.z = Math.PI / 2; c.position.y += 0.37; for (const dz of [-0.26, 0.26]) { const cr = grp(scene, x, floorY(x, z), z); cr.rotation.y = ry; box(cr, 0.45, 0.05, dz, 0.8, 0.1, 0.09, mats.beam, { tile: 0.8 }); for (const sx of [-1, 1]) { const w = box(cr, 0.45 + sx * 0.3, 0.11, dz, 0.2, 0.1, 0.09, mats.beam, { tile: 0.8 }); w.rotation.z = sx * 0.6; } } }
    c.rotation.y = ry; circles.push([x, z, 0.42]); };
  cask(3.3, -1.0, 0.3); cask(3.7, -0.1, 1.2); cask(3.1, 0.75, 2, true);
  const sh = grp(scene, -1.75, 0, -2.95); for (const y of [0.5, 1.1, 1.7]) box(sh, 0, y, 0, 1.5, 0.04, 0.4, mats.beam, { tile: 0.8 }); for (const s of [-1, 1]) box(sh, s * 0.74, 0.95, 0, 0.06, 1.9, 0.4, mats.beam, { rot: true, tile: 0.8 });
  for (let i = 0; i < 9; i++) { const hh = R.range(0.14, 0.3); cyl(sh, R.range(-0.6, 0.6), [0.52, 1.12, 1.72][i % 3] + hh / 2, R.range(-0.08, 0.08), 0.05, 0.06, hh, plain(R.pick([0x26331f, 0x3b2a1a, 0x444a48]), 0.3), 10); }
  solid(-1.75, -2.95, 1.6, 0.6);

  // ---- gallery (built room inside the rock) ----
  const gx = GA.c[0], gz = GA.c[1], ghx = GA.h[0] - 0.12, ghz = GA.h[1] - 0.12, gH = GA.H - 0.12;
  const gw = M('plaster', { color: 0x5c4038, macro: 0.5 }), gfl = M('floorPlanks', { color: 0xb09880 });
  box(scene, gx, -0.03, gz, ghx * 2, 0.1, ghz * 2, gfl); box(scene, gx, gH + 0.05, gz, ghx * 2, 0.1, ghz * 2, M('plaster', { color: 0x8e887a, macro: 0.5 }), { cast: false });
  wall(scene, 'x', gz - ghz, gx - ghx, gx + ghx, 0, gH, 0.1, gw, [{ a: gx - 0.75, b: gx + 0.75, y0: 0, y1: 2.2 }]);  // north: studio
  wall(scene, 'x', gz + ghz, gx - ghx, gx + ghx, 0, gH, 0.1, gw);
  wall(scene, 'z', gx - ghx, gz - ghz, gz + ghz, 0, gH, 0.1, gw, [{ a: gz - 0.9, b: gz + 0.9, y0: 0, y1: 2.25 }]);   // west: crawlway entrance
  wall(scene, 'z', gx + ghx, gz - ghz, gz + ghz, 0, gH, 0.1, gw);
  box(scene, gx, gH - 0.1, gz - ghz + 0.07, ghx * 2, 0.16, 0.06, mats.wood, { cast: false, tile: 0.8 });
  const nw = ghx - 0.9, ww = ghz - 1.05;
  for (const [x, z, w, d] of [[gx - 0.9 - nw / 2, gz - ghz + 0.07, nw, 0.03], [gx + 0.9 + nw / 2, gz - ghz + 0.07, nw, 0.03], [gx, gz + ghz - 0.07, ghx * 2, 0.03], [gx - ghx + 0.07, gz - 1.05 - ww / 2, 0.03, ww], [gx - ghx + 0.07, gz + 1.05 + ww / 2, 0.03, ww], [gx + ghx - 0.07, gz, 0.03, ghz * 2]]) { box(scene, x, 0.45, z, w, 0.9, d, mats.wood, { rot: true, cast: false }); box(scene, x, gH - 0.1, z, w, 0.16, d + 0.03, mats.wood, { cast: false, tile: 0.8 }); }
  // timber-framed, plank-lined entrances so the openings read as doorways rather than holes
  const portal = (cx, cz, ry, w, h, depth) => { const p = grp(scene, cx, 0, cz); p.rotation.y = ry; const bd = mats.boards, bmm = mats.beam;   // local +z runs into the passage
    for (const s of [-1, 1]) { box(p, s * (w / 2 + 0.07), h / 2, -0.02, 0.16, h + 0.1, 0.26, bmm, { rot: true, tile: 0.8 }); for (let i = 0; i < 5; i++) box(p, s * (w / 2 + 0.03), h * (i + 0.5) / 5, depth / 2 + 0.1, 0.04, h / 5 - 0.015, depth, bd, { tile: 0.6, cast: false }); for (const z of [0.45, depth - 0.1]) box(p, s * (w / 2 - 0.03), h / 2, z, 0.1, h, 0.1, bmm, { rot: true, tile: 0.8 }); }
    box(p, 0, h + 0.1, -0.02, w + 0.5, 0.2, 0.28, bmm, { tile: 0.8 }); box(p, 0, 0.02, 0.02, w, 0.04, 0.3, bmm, { tile: 0.8, cast: false });
    const n = Math.round(w / 0.22); for (let i = 0; i < n; i++) box(p, -w / 2 + (i + 0.5) * w / n, h + 0.03, depth / 2 + 0.1, w / n - 0.012, 0.04, depth, bd, { tile: 0.6, rot: true, cast: false });
    for (const z of [0.45, depth - 0.1]) box(p, 0, h - 0.06, z, w, 0.1, 0.1, bmm, { tile: 0.8 });
    for (let i = 0; i < Math.round(depth / 0.24); i++) box(p, 0, 0.012, 0.25 + i * 0.24, w - 0.1, 0.03, 0.2, bd, { tile: 0.6, cast: false }); };
  portal(gx - ghx - 0.02, gz, -Math.PI / 2, 1.8, 2.25, 1.5); solid(gx - ghx - 0.8, gz - 0.97, 1.6, 0.12); solid(gx - ghx - 0.8, gz + 0.97, 1.6, 0.12);
  portal(gx, gz - ghz - 0.02, Math.PI, 1.5, 2.2, 1.2);
  // empty frames, and paler rectangles where others once hung
  const pale = new THREE.MeshStandardMaterial({ color: 0x9a7468, roughness: 1, transparent: true, opacity: 0.13, polygonOffset: true, polygonOffsetFactor: -1 });
  const frameM = M('metal', { color: 0x6e5424, metal: 0.4, rough: 1 });
  const emptyFrame = (x, y, z, ry, w, h, tilt = 0) => { const f = grp(scene, x, y, z); f.rotation.y = ry; f.rotation.z = tilt; for (const s of [-1, 1]) { box(f, 0, s * h / 2, 0, w + 0.1, 0.07, 0.04, frameM); box(f, s * w / 2, 0, 0, 0.07, h, 0.04, frameM); } plane(f, 0, 0, -0.012, w, h, plain(0x2a1a16, 1)); };
  plane(scene, gx - 2.6, 1.75, gz + ghz - 0.055, 0.9, 1.2, pale, { ry: Math.PI }); plane(scene, gx + 2.7, 1.8, gz + ghz - 0.055, 1.0, 0.7, pale, { ry: Math.PI });
  plane(scene, gx - ghx + 0.055, 1.75, gz - 2.3, 1.2, 0.9, pale, { ry: Math.PI / 2 }); emptyFrame(gx - ghx + 0.08, 1.7, gz + 2.2, Math.PI / 2, 0.8, 1.05, 0.05); plane(scene, gx + ghx - 0.055, 1.75, gz + 0.6, 1.5, 1.0, pale, { ry: -Math.PI / 2 }); emptyFrame(gx + ghx - 0.08, 1.75, gz - 1.7, -Math.PI / 2, 0.7, 0.9, -0.04);
  plane(scene, gx - 1.6, 1.8, gz - ghz + 0.055, 1.1, 0.8, pale); emptyFrame(gx - 3.0, 0.42, gz - ghz + 0.12, 0.0, 0.7, 0.55, 0.06);
  const bench = grp(scene, gx + 0.4, 0, gz + 0.9); box(bench, 0, 0.42, 0, 1.6, 0.07, 0.45, mats.wood); for (const s of [-1, 1]) box(bench, s * 0.68, 0.2, 0, 0.08, 0.4, 0.4, mats.wood, { rot: true }); solid(gx + 0.4, gz + 0.9, 1.6, 0.5);
  const paint = props.painting(1.25, 0.92); paint.position.set(gx, 1.75, gz + ghz - 0.09); paint.rotation.y = Math.PI; scene.add(paint);
  const plate = box(scene, gx, 1.14, gz + ghz - 0.06, 0.22, 0.05, 0.01, mats.brass, { cast: false });

  // ---- studio ----
  const sx = ST.c[0], sz = ST.c[1], shx = ST.h[0] - 0.12, shz = ST.h[1] - 0.12, sH = ST.H - 0.12, spl = M('plaster', { color: 0xbdb6a4 });
  box(scene, sx, -0.03, sz, shx * 2, 0.1, shz * 2, M('floorPlanks', { color: 0xc8baa4 })); box(scene, sx, sH + 0.05, sz, shx * 2, 0.1, shz * 2, M('plaster', { color: 0x8e887a, macro: 0.5 }), { cast: false });
  wall(scene, 'x', sz - shz, sx - shx, sx + shx, 0, sH, 0.1, spl, [{ a: sx - 0.62, b: sx + 0.62, y0: 0, y1: 1.25 }]);
  wall(scene, 'x', sz + shz, sx - shx, sx + shx, 0, sH, 0.1, spl, [{ a: sx - 0.75, b: sx + 0.75, y0: 0, y1: 2.2 }]); wall(scene, 'z', sx + shx, sz - shz, sz + shz, 0, sH, 0.1, spl);
  wall(scene, 'z', sx - shx, sz - shz, sz + shz, 0, sH, 0.1, spl);
  const spM = new THREE.MeshStandardMaterial({ map: splatTex(), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  plane(scene, sx - 0.3, 0.025, sz + 0.3, 4.6, 4.6, spM, { rx: -Math.PI / 2, recv: true }); plane(scene, sx + shx - 0.06, 1.3, sz + 0.4, 3.4, 2.4, spM, { ry: -Math.PI / 2, recv: true }); plane(scene, sx - shx + 0.06, 1.4, sz - 0.2, 3.0, 2.2, spM, { ry: Math.PI / 2, recv: true });
  // fireplace + flue (north wall)
  const fp = grp(scene, sx, 0, sz - shz); for (const s of [-1, 1]) box(fp, s * 0.82, 0.8, 0.14, 0.4, 1.6, 0.4, mats.brick, { tile: 1 }); box(fp, 0, 1.45, 0.14, 2.04, 0.4, 0.4, mats.brick, { tile: 1 }); box(fp, 0, 1.7, 0.2, 2.3, 0.1, 0.55, mats.beam, { tile: 0.8 }); box(fp, 0, 2.5, 0.1, 1.5, 1.5, 0.3, mats.brick, { tile: 1 }); box(fp, 0, 0.04, 0.4, 2.0, 0.08, 1.0, mats.stone, { tile: 1.5 });
  for (let i = 0; i < 7; i++) sph(fp, R.range(-0.4, 0.4), 0.09, R.range(-0.2, 0.2), R.range(0.04, 0.09), plain(0x0b0a0a, 1), 1, 0.6, 1, 8);
  solid(sx - 0.82, sz - shz + 0.14, 0.45, 0.6); solid(sx + 0.82, sz - shz + 0.14, 0.45, 0.6);
  // easel, stool, work table
  const ea = grp(scene, sx - 1.7, 0, sz + 2.1); ea.rotation.y = 2.4; for (const s of [-1, 1]) { const l = box(ea, s * 0.32, 0.95, 0, 0.05, 1.95, 0.05, mats.paleWood, { rot: true }); l.rotation.z = -s * 0.13; } const bl = box(ea, 0, 0.9, -0.42, 0.05, 1.9, 0.05, mats.paleWood, { rot: true }); bl.rotation.x = -0.42; box(ea, 0, 0.78, 0.05, 0.85, 0.05, 0.1, mats.paleWood);
  const cv = box(ea, 0, 1.33, 0.07, 0.8, 1.05, 0.03, plain(0xd9d2bf, 0.9)); cv.rotation.x = -0.1; plane(ea, 0, 1.33, 0.092, 0.74, 0.98, new THREE.MeshStandardMaterial({ map: splatTex(), transparent: true, opacity: 0.5, roughness: 0.8 }), { rx: -0.1 });
  circles.push([sx - 1.7, sz + 2.1, 0.6]);
  const wt = grp(scene, sx + 2.2, 0, sz + 0.9); box(wt, 0, 0.8, 0, 0.7, 0.05, 1.6, mats.paleWood, { tile: 0.9 }); for (const a of [-1, 1]) for (const b of [-1, 1]) box(wt, a * 0.3, 0.39, b * 0.72, 0.06, 0.78, 0.06, mats.paleWood, { rot: true });
  for (let i = 0; i < 8; i++) { const hh = R.range(0.08, 0.18), jx = R.range(-0.22, 0.22), jz = R.range(-0.65, 0.65); cyl(wt, jx, 0.825 + hh / 2, jz, 0.04, 0.04, hh, plain(R.pick([0x7c2f28, 0x2f4d6b, 0xc9a23c, 0x777c78, 0x3f6b46]), 0.35), 10); if (i % 2) { const b = cyl(wt, jx, 0.83 + hh + 0.08, jz, 0.006, 0.006, 0.26, mats.paleWood, 5); b.rotation.z = R.range(-0.3, 0.3); } }
  solid(sx + 2.2, sz + 0.9, 0.8, 1.7);
  const stool = grp(scene, sx - 1.5, 0, sz + 0.9); cyl(stool, 0, 0.5, 0, 0.17, 0.17, 0.04, mats.wood, 14); for (let i = 0; i < 3; i++) { const l = cyl(stool, Math.cos(i * 2.09) * 0.13, 0.25, Math.sin(i * 2.09) * 0.13, 0.018, 0.022, 0.5, mats.wood, 6); } circles.push([sx - 1.5, sz + 0.9, 0.22]);

  // bones near the troll's post
  const bone = plain(0xcfc6ac, 0.7);
  for (let i = 0; i < 14; i++) { const x = TR.c[0] + R.range(-3.5, 3.5), z = TR.c[1] + R.range(-3, 3); const b = cyl(scene, x, floorY(x, z) + 0.03, z, 0.018, 0.022, R.range(0.2, 0.45), bone, 6); b.rotation.set(Math.PI / 2, 0, R() * 6.283); }
  const skull = sph(scene, 2.6, floorY(2.6, -19) + 0.09, -19, 0.1, bone, 1, 0.95, 1.15, 14); sph(scene, 2.6, floorY(2.6, -19) + 0.05, -18.9, 0.06, bone, 1, 0.8, 1, 10);

  // ---- troll ----
  const troll = buildTroll(); const TP = { x: 0.6, z: -16.8 }; troll.root.position.set(TP.x, floorY(TP.x, TP.z), TP.z); scene.add(troll.root);

  const trollAt = new THREE.Vector3(TP.x, 1.5, TP.z), HOME = TP.x;
  const zone = {
    name: 'cave', scene, dark: true, ambience: 'cave', troll, trollPos: TP,
    env: { exposure: 1.0, rays: 0, bloom: 0.22, ao: 1.0 },
    spawn: { stairs: [-2.35, 2.15, -Math.PI * 0.45], flue: [ST.c[0], ST.c[1] - 1.2, Math.PI] },
    groundY: floorY, surface: (x, z) => (built(x, 1, z) < 0 ? 'wood' : 'stone'),
    roomAt: (x, z) => (z < -10.5 ? 'troll' : Math.abs(x - sx) < shx + 0.3 && Math.abs(z - sz) < shz + 0.5 ? 'studio' : x > gx - ghx - 0.3 && z > gz - ghz - 0.4 ? 'gallery' : 'cellar'),
    blocked(x, z, r) {
      for (const b of solids) if (x > b[0] - r && x < b[1] + r && z > b[2] - r && z < b[3] + r) return true;
      for (const c of circles) { const dx = x - c[0], dz = z - c[1], rr = c[2] + r; if (dx * dx + dz * dz < rr * rr) return true; }
      if (zone._trollAlive) { const dx = x - TP.x, dz = z - TP.z; if (dx * dx + dz * dz < 1.25 * 1.25) return true; if (z < -12.5 && (x > 4.2 || x < -4.2)) return 'troll'; }
      if (z < -11 && (x > 9.2 || x < -8.6)) return 'beyond';
      const b = built(x, 1, z);
      if (b < -0.05) { // built rooms: straight walls
        const inG = Math.abs(x - gx) < ghx - r && Math.abs(z - gz) < ghz - r, inS = Math.abs(x - sx) < shx - r && Math.abs(z - sz) < shz - r;
        const doorGS = Math.abs(x - gx) < 0.75 - r * 0.6 && z < gz && z > sz, doorN = Math.abs(z - gz) < 0.9 - r * 0.6 && x < gx;
        return !(inG || inS || doorGS || doorN);
      }
      for (const y of [0.75, 1.72]) { if (field(x, y, z) > -0.04) return true; for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785; if (field(x + Math.cos(a) * r, y, z + Math.sin(a) * r) > -0.02) return true; } }
      return false;
    },
    interactables: [
      { id: 'upstairs', pos: new THREE.Vector3(-3.55, 0.9, 2.5), r: 1.9, label: (s) => (s.flags.trapShut && !s.flags.trapFree ? 'Try the trapdoor' : 'Climb the stairs') },
      { id: 'troll', pos: trollAt, r: 3.4, label: (s) => (s.flags.troll ? null : s.fh || (s.items.sword === 'inv' ? 'Strike at the troll' : 'Face the troll')) },
      { id: 'painting', pos: new THREE.Vector3(gx, 1.7, gz + ghz - 0.3), r: 2.0, label: (s) => (s.items.painting === 'home' ? 'Take the painting' : null) },
      { id: 'flue', pos: new THREE.Vector3(sx, 0.9, sz - shz + 0.5), r: 1.7, label: () => 'Climb up the chimney' },
      { id: 'trunk', pos: new THREE.Vector3(-2.2, 0.5, -1.75), r: 1.6, label: () => 'Examine the trunk' },
      { id: 'casks', pos: new THREE.Vector3(3.4, 0.6, -0.2), r: 1.6, label: () => 'Examine the casks' },
      { id: 'plate', pos: new THREE.Vector3(gx, 1.2, gz + ghz - 0.3), r: 1.6, label: (s) => (s.items.painting !== 'home' ? 'Read the brass plate' : null) },
      { id: 'easel', pos: new THREE.Vector3(sx - 1.7, 1.3, sz + 2.1), r: 1.7, label: () => 'Examine the easel' },
      { id: 'beyondE', pos: new THREE.Vector3(8.8, 1.4, -17.4), r: 1.8, label: (s) => (s.flags.troll ? 'Peer down the east passage' : null) },
      { id: 'beyondW', pos: new THREE.Vector3(-8.2, 1.4, -15.2), r: 1.8, label: (s) => (s.flags.troll ? 'Peer down the west passage' : null) },
    ],
    _trollAlive: true,
    refresh(s) { paint.visible = s.items.painting === 'home'; plate.visible = true; zone._trollAlive = !s.flags.troll; if (s.flags.troll && !troll.dying) troll.root.visible = false; zone._calm = s.calm > 0; cellarFx.refresh(s); },
    snap() { cellarFx.snap(); },
    update(dt, t, player, s) {
      const calm = !!s && s.calm > 0, wary = !!s && s.wary > 0;
      if (zone._trollAlive && !troll.dying) { // patrols its post until someone comes close
        const d = Math.hypot(player.pos.x - TP.x, player.pos.z - TP.z), far = d > 5.5 && !calm;
        zone._pt = (zone._pt || 0) + (far ? dt : 0); const want = wary ? TP.x - Math.sign(player.pos.x - TP.x || 1) * 0 : HOME + Math.sin(zone._pt * 0.32) * 2.4;
        const step = Math.max(-dt * 0.8, Math.min(dt * 0.8, want - TP.x)); if (far) TP.x += step; troll.walk = far ? Math.abs(step) / Math.max(dt, 1e-4) : 0;
        troll.root.position.x = TP.x; troll.root.position.y = floorY(TP.x, TP.z); trollAt.x = TP.x;
      }
      troll.update(dt, t, player, zone._trollAlive, calm ? 'eat' : wary ? 'wary' : ''); cellarFx.update(dt, t);
    },
  };
  return zone;
}
