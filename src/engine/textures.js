// Procedural PBR textures. Everything is generated at load time: no external image assets.
import * as THREE from 'three';
import { noise2, tfbm, clamp, smooth, lerp, rng } from './noise.js';

let maxAniso = 8;
export function setAnisotropy(a) { maxAniso = a; }
const cache = new Map();

const tn = (u, v, fx, fy, seed) => {
  // anisotropic tileable value noise
  const x = u * fx, y = v * fy;
  const xi = Math.floor(x), yi = Math.floor(y);
  const f = (t) => t * t * (3 - 2 * t);
  const xf = f(x - xi), yf = f(y - yi);
  const H = (a, b) => noise2(((a % fx) + fx) % fx + 0.5, ((b % fy) + fy) % fy + 0.5, seed) ;
  const a = hh(((xi % fx) + fx) % fx, ((yi % fy) + fy) % fy, seed), b = hh((((xi + 1) % fx) + fx) % fx, ((yi % fy) + fy) % fy, seed);
  const c = hh(((xi % fx) + fx) % fx, (((yi + 1) % fy) + fy) % fy, seed), d = hh((((xi + 1) % fx) + fx) % fx, (((yi + 1) % fy) + fy) % fy, seed);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
};
function hh(x, y, s) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s + 7, 2147483647);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function dataTex(data, size, srgb) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = maxAniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** fn(u,v,o) fills o.r,o.g,o.b (sRGB 0..1), o.h (height 0..1), o.rough (0..1). */
export function makePBR(size, fn, normalStrength = 2) {
  const N = size, col = new Uint8Array(N * N * 4), rgh = new Uint8Array(N * N * 4), H = new Float32Array(N * N);
  const o = { r: 0, g: 0, b: 0, h: 0, rough: 0.8 };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    o.rough = 0.8; o.h = 0.5;
    fn((x + 0.5) / N, (y + 0.5) / N, o);
    const i = (y * N + x) * 4;
    col[i] = clamp(o.r) * 255; col[i + 1] = clamp(o.g) * 255; col[i + 2] = clamp(o.b) * 255; col[i + 3] = 255;
    const r = clamp(o.rough) * 255; rgh[i] = r; rgh[i + 1] = r; rgh[i + 2] = 0; rgh[i + 3] = 255;
    H[y * N + x] = o.h;
  }
  const nrm = new Uint8Array(N * N * 4);
  const s = normalStrength * N / 256;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const xl = H[y * N + ((x + N - 1) % N)], xr = H[y * N + ((x + 1) % N)];
    const yd = H[((y + N - 1) % N) * N + x], yu = H[((y + 1) % N) * N + x];
    let nx = (xl - xr) * s, ny = (yd - yu) * s, nz = 1;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * N + x) * 4;
    nrm[i] = (nx * 0.5 + 0.5) * 255; nrm[i + 1] = (ny * 0.5 + 0.5) * 255; nrm[i + 2] = (nz * 0.5 + 0.5) * 255; nrm[i + 3] = 255;
  }
  return { map: dataTex(col, N, true), normalMap: dataTex(nrm, N, false), roughnessMap: dataTex(rgh, N, false) };
}

const mix3 = (o, r, g, b, t) => { o.r = lerp(o.r, r, t); o.g = lerp(o.g, g, t); o.b = lerp(o.b, b, t); };
const mul = (o, k) => { o.r *= k; o.g *= k; o.b *= k; };

const defs = {
  // Painted clapboard siding: v runs up the wall. ~8 courses per tile.
  clapboard: (S) => makePBR(S, (u, v, o) => {
    const rows = 8, bv = v * rows, bi = Math.floor(bv), bf = bv - bi;
    const jointU = hh(bi, 3, 1), du = Math.abs(((u - jointU + 1.5) % 1) - 0.5);
    const joint = du < 0.0025 ? 1 : 0;
    o.h = 0.25 + 0.7 * (1 - bf) * (1 - bf * 0.2) - (bf < 0.04 ? 0.25 : 0) - joint * 0.3;
    const boardTint = 0.93 + 0.1 * hh(bi, 9, 2);
    const fine = tn(u, v, 256, 64, 3);
    o.r = 0.86 * boardTint; o.g = 0.855 * boardTint; o.b = 0.80 * boardTint;
    mul(o, 0.93 + 0.1 * fine);
    // grime collects under each lap and in streaks
    const streak = tn(u, v, 48, 2, 5), blot = tfbm(u, v, 3, 5, 11);
    mul(o, 1 - 0.42 * smooth(0.8, 1.0, bf) - 0.10 * smooth(0.0, 0.12, 0.12 - bf) - 0.2 * smooth(0.55, 0.9, streak) * blot);
    mix3(o, 0.42, 0.47, 0.32, 0.18 * smooth(0.55, 0.8, tfbm(u, v, 2, 4, 23)));   // algae tint
    // peeling paint -> bare silvered wood
    const peel = tfbm(u, v, 5, 5, 41) + 0.25 * tn(u, v, 12, 40, 6) + (bf < 0.18 ? 0.09 : 0);
    const pk = smooth(0.86, 0.9, peel);
    if (pk > 0) {
      const g = 0.75 + 0.5 * tn(u, v, 8, 160, 8);
      mix3(o, 0.56 * g, 0.52 * g, 0.46 * g, pk); o.h -= 0.07 * pk; o.rough = lerp(0.72, 0.95, pk);
    } else o.rough = 0.7 + 0.1 * fine;
    if (joint) mul(o, 0.7);
  }, 3.2),

  floorPlanks: (S) => makePBR(S, (u, v, o) => {
    const n = 6, pu = u * n, pi = Math.floor(pu), pf = pu - pi;
    const off = hh(pi, 1, 4), pv = (v + off) % 1, seam = Math.abs(((pv * 2) % 1) - 0.5) > 0.4965 ? 1 : 0;
    const id = pi * 7 + Math.floor(pv * 2);
    const gap = pf < 0.018 || pf > 0.982 || seam ? 1 : 0;
    const gr = tn(u + off, v, 96, 6, 2 + pi) * 0.6 + tn(u, v, 256, 16, 7) * 0.4;
    const wav = Math.sin((v * 6 + tn(u, v, 12, 3, id) * 3 + off * 9) * 6.283) * 0.5 + 0.5;
    const tint = 0.78 + 0.4 * hh(id, 5, 5);
    const wear = tfbm(u, v, 3, 5, 77);
    let k = (0.62 + 0.3 * gr + 0.1 * wav) * tint;
    o.r = 0.40 * k; o.g = 0.27 * k; o.b = 0.16 * k;
    mix3(o, 0.36, 0.31, 0.25, 0.55 * smooth(0.5, 0.75, wear)); // dusty, worn-grey patches
    o.h = 0.6 + 0.12 * gr - gap * 0.5 - 0.05 * wear;
    if (gap) mul(o, 0.25);
    const nd = Math.hypot((pf - 0.5) * 0.4, ((pv * 2) % 1) - 0.04);
    if (Math.abs(pf - 0.5) < 0.3 && Math.hypot((pf - 0.25) / n, ((pv * 2) % 1 - 0.06) / 2) < 0.006) { mul(o, 0.3); o.h -= 0.1; }
    o.rough = 0.62 + 0.25 * wear + 0.1 * gr;
  }, 2.4),

  darkWood: (S) => makePBR(S, (u, v, o) => {
    const gr = tn(u, v, 128, 5, 2) * 0.55 + tn(u, v, 300, 20, 7) * 0.45;
    const ring = Math.sin((u * 9 + tfbm(u, v, 2, 3, 5) * 4) * 6.283) * 0.5 + 0.5;
    const k = 0.55 + 0.4 * gr + 0.12 * ring;
    o.r = 0.30 * k; o.g = 0.19 * k; o.b = 0.11 * k;
    const dust = tfbm(u, v, 4, 4, 55);
    mix3(o, 0.33, 0.30, 0.26, 0.25 * smooth(0.5, 0.8, dust));
    o.h = 0.5 + 0.25 * gr + 0.08 * ring; o.rough = 0.5 + 0.3 * dust;
  }, 1.6),

  beam: (S) => makePBR(S, (u, v, o) => {
    const gr = tn(u, v, 96, 4, 12) * 0.6 + tn(u, v, 256, 12, 17) * 0.4;
    const crack = smooth(0.78, 0.86, tn(u, v, 40, 2, 31));
    const k = 0.5 + 0.5 * gr;
    o.r = 0.27 * k; o.g = 0.2 * k; o.b = 0.14 * k;
    mul(o, 1 - 0.7 * crack);
    o.h = 0.5 + 0.3 * gr - 0.4 * crack; o.rough = 0.9;
  }, 3),

  plaster: (S) => makePBR(S, (u, v, o) => {
    const a = tfbm(u, v, 3, 6, 3), b = tfbm(u, v, 24, 4, 9), st = tn(u, v, 20, 2, 4);
    const k = 0.82 + 0.2 * a;
    o.r = 0.80 * k; o.g = 0.75 * k; o.b = 0.64 * k;
    mix3(o, 0.45, 0.38, 0.26, 0.4 * smooth(0.52, 0.8, tfbm(u, v, 2, 5, 19)) * (0.5 + 0.5 * st));
    const cr = Math.abs(tfbm(u, v, 4, 5, 61) - 0.5);
    const crack = (1 - smooth(0.0, 0.003, cr)) * smooth(0.45, 0.7, tfbm(u, v, 2, 3, 97));
    mul(o, 1 - 0.35 * crack);
    o.h = 0.5 + 0.2 * b + 0.2 * a - 0.3 * crack; o.rough = 0.9;
  }, 1.4),

  wallpaper: (S) => makePBR(S, (u, v, o) => {
    const su = (u * 8) % 1, stripe = smooth(0.42, 0.5, Math.abs(su - 0.5));
    const motif = Math.pow(Math.max(0, Math.sin(v * 16 * 6.283) * Math.cos((u * 8 + 0.5) * 6.283)), 3) * (1 - stripe);
    o.r = lerp(0.50, 0.37, stripe); o.g = lerp(0.52, 0.42, stripe); o.b = lerp(0.40, 0.33, stripe);
    mix3(o, 0.62, 0.58, 0.42, 0.5 * motif);
    const a = tfbm(u, v, 3, 6, 13), w = tfbm(u, v, 2, 5, 71), st = tn(u, v, 24, 2, 9);
    mul(o, 0.8 + 0.3 * a);
    mix3(o, 0.33, 0.27, 0.17, 0.6 * smooth(0.5, 0.78, w) * (0.4 + 0.6 * st)); // water stains
    const tear = smooth(0.80, 0.82, tfbm(u, v, 5, 4, 91));
    mix3(o, 0.66, 0.62, 0.53, tear);
    o.h = 0.5 + 0.08 * tfbm(u, v, 40, 3, 2) - 0.2 * tear + (su < 0.01 ? -0.1 : 0); o.rough = 0.88;
  }, 1.0),

  stone: (S) => makePBR(S, (u, v, o) => {
    const rows = 6, rv = v * rows, ri = Math.floor(rv), rf = rv - ri;
    const cols = 3 + Math.floor(hh(ri, 1, 2) * 2), cu = (u + hh(ri, 2, 3)) * cols, ci = Math.floor(cu) % cols, cf = cu - Math.floor(cu);
    const wob = (tfbm(u, v, 12, 3, 5) - 0.5) * 0.12;
    const mort = 1 - smooth(0.03, 0.09, Math.min(rf + wob, 1 - rf - wob, (cf + wob) * 0.6, (1 - cf - wob) * 0.6));
    const id = ri * 13 + ci, tint = 0.82 + 0.3 * hh(id, 4, 6), n = tfbm(u, v, 10, 5, id % 7), f = tfbm(u, v, 48, 3, 8);
    const k = tint * (0.7 + 0.5 * n);
    o.r = 0.46 * k; o.g = 0.45 * k; o.b = 0.41 * k;
    mix3(o, 0.33, 0.37, 0.22, 0.35 * smooth(0.5, 0.75, tfbm(u, v, 3, 4, 44))); // moss/lichen
    mix3(o, 0.26, 0.24, 0.21, mort);
    o.h = (1 - mort) * (0.55 + 0.3 * n + 0.1 * f) + mort * 0.15; o.rough = 0.9;
  }, 3.0),

  brick: (S) => makePBR(S, (u, v, o) => {
    const rows = 12, rv = v * rows, ri = Math.floor(rv), rf = rv - ri;
    const cu = (u * 4 + (ri % 2) * 0.5), ci = Math.floor(cu), cf = cu - ci;
    const mort = 1 - smooth(0.04, 0.1, Math.min(rf, 1 - rf, cf * 0.45, (1 - cf) * 0.45));
    const id = ri * 31 + (ci % 4), n = tfbm(u, v, 16, 4, 3), tint = 0.7 + 0.5 * hh(id, 2, 9);
    o.r = 0.46 * tint * (0.8 + 0.3 * n); o.g = 0.24 * tint * (0.8 + 0.3 * n); o.b = 0.17 * tint;
    mix3(o, 0.12, 0.11, 0.1, 0.5 * smooth(0.45, 0.8, tfbm(u, v, 3, 4, 29))); // soot
    mix3(o, 0.45, 0.42, 0.38, mort);
    o.h = (1 - mort) * (0.6 + 0.25 * n) + mort * 0.2; o.rough = 0.92;
  }, 2.6),

  shingles: (S) => makePBR(S, (u, v, o) => {
    const rows = 8, rv = v * rows, ri = Math.floor(rv), rf = rv - ri;
    const cu = u * 8 + hh(ri, 1, 1) * 0.7, ci = Math.floor(cu), cf = cu - ci, id = ri * 17 + (ci % 8);
    const gap = cf < 0.035 ? 1 : 0, lift = hh(id, 3, 2);
    const gr = tn(u, v, 200, 6, 4), tint = 0.6 + 0.6 * hh(id, 5, 3);
    const k = tint * (0.7 + 0.4 * gr);
    o.r = 0.30 * k; o.g = 0.28 * k; o.b = 0.25 * k;
    mix3(o, 0.25, 0.33, 0.16, 0.6 * smooth(0.48, 0.72, tfbm(u, v, 3, 5, 52)) * smooth(0.2, 0.9, 1 - rf)); // moss
    mul(o, 1 - 0.5 * smooth(0.8, 1, rf));
    o.h = 0.3 + 0.6 * (1 - rf) * (0.8 + 0.2 * lift) - gap * 0.4 + 0.05 * gr; o.rough = 0.95;
    if (gap) mul(o, 0.4);
  }, 3.4),

  rock: (S) => makePBR(S, (u, v, o) => {
    const a = tfbm(u, v, 3, 7, 1, 0.55), b = 1 - Math.abs(tfbm(u, v, 5, 5, 9) - 0.5) * 2, c = tfbm(u, v, 32, 3, 4);
    const strata = tn(u, v, 2, 24, 3) * 0.5 + tn(u, v, 4, 60, 6) * 0.5;
    const k = 0.45 + 0.6 * a + 0.15 * strata;
    o.r = 0.36 * k; o.g = 0.34 * k; o.b = 0.31 * k;
    mix3(o, 0.38, 0.27, 0.18, 0.35 * smooth(0.5, 0.8, tfbm(u, v, 2, 4, 37))); // iron staining
    const crack = Math.pow(b, 22);
    mul(o, 1 - 0.35 * crack);
    const wet = smooth(0.55, 0.75, tfbm(u, v, 3, 4, 88));
    mul(o, 1 - 0.3 * wet);
    o.h = 0.2 + 0.6 * a + 0.12 * c + 0.1 * strata - 0.15 * crack; o.rough = lerp(0.92, 0.45, wet);
  }, 3.2),

  bark: (S) => makePBR(S, (u, v, o) => {
    const w = tfbm(u, v, 3, 3, 4) * 0.25;
    const r1 = 1 - Math.abs(tn(u + w, v, 14, 3, 2) - 0.5) * 2, r2 = 1 - Math.abs(tn(u + w, v, 30, 8, 5) - 0.5) * 2;
    const fur = Math.pow(r1, 2.2) * 0.7 + Math.pow(r2, 2) * 0.3;
    const n = tfbm(u, v, 20, 4, 8);
    const k = 0.4 + 0.75 * (1 - fur) + 0.2 * n;
    o.r = 0.26 * k; o.g = 0.22 * k; o.b = 0.17 * k;
    mix3(o, 0.30, 0.38, 0.20, 0.5 * smooth(0.5, 0.72, tfbm(u, v, 3, 4, 63))); // moss
    mix3(o, 0.52, 0.55, 0.48, 0.35 * smooth(0.68, 0.8, tfbm(u, v, 7, 3, 71)));  // lichen
    o.h = 0.9 - 0.8 * fur + 0.1 * n; o.rough = 0.95;
  }, 4.5),

  ground: (S) => makePBR(S, (u, v, o) => {
    // neutral-ish detail layer: multiplied over the terrain macro colour
    const a = tfbm(u, v, 6, 6, 2), b = tfbm(u, v, 40, 3, 6), leaf = smooth(0.58, 0.64, tfbm(u, v, 22, 3, 14));
    const twig = 1 - smooth(0, 0.012, Math.abs(tfbm(u, v, 9, 3, 33) - 0.5));
    const k = 0.72 + 0.45 * a + 0.2 * b;
    o.r = 0.5 * k; o.g = 0.5 * k; o.b = 0.5 * k;
    mix3(o, 0.66, 0.52, 0.36, 0.55 * leaf);
    mix3(o, 0.4, 0.36, 0.3, 0.16 * twig);
    o.h = 0.4 + 0.3 * a + 0.2 * b + 0.12 * leaf + 0.05 * twig; o.rough = 0.95;
  }, 2.6),

  weathered: (S) => makePBR(S, (u, v, o) => {
    const gr = tn(u, v, 96, 4, 12) * 0.6 + tn(u, v, 256, 12, 17) * 0.4, crack = smooth(0.8, 0.88, tn(u, v, 40, 2, 31)), blot = tfbm(u, v, 3, 4, 5);
    const k = 0.6 + 0.5 * gr;
    o.r = 0.52 * k; o.g = 0.49 * k; o.b = 0.44 * k;
    mix3(o, 0.4, 0.33, 0.24, 0.5 * smooth(0.45, 0.75, blot));
    mul(o, 1 - 0.6 * crack);
    o.h = 0.5 + 0.3 * gr - 0.4 * crack; o.rough = 0.95;
  }, 3),

  painted: (S) => makePBR(S, (u, v, o) => {
    const gr = tn(u, v, 128, 5, 2) * 0.55 + tn(u, v, 300, 20, 7) * 0.45, a = tfbm(u, v, 4, 5, 3);
    const k = 0.82 + 0.14 * gr + 0.1 * a;
    o.r = o.g = o.b = k;
    const chip = smooth(0.8, 0.84, tfbm(u, v, 9, 4, 19) + 0.2 * tn(u, v, 10, 50, 4));
    mix3(o, 0.74, 0.68, 0.58, chip); mul(o, 1 - 0.25 * smooth(0.5, 0.8, tfbm(u, v, 2, 4, 44)));
    o.h = 0.55 + 0.12 * gr - 0.12 * chip; o.rough = 0.62 + 0.3 * chip;
  }, 1.6),

  hide: (S) => makePBR(S, (u, v, o) => {
    const a = tfbm(u, v, 4, 6, 3), wart = Math.pow(tfbm(u, v, 22, 3, 8), 3) * 2.2, fold = 1 - Math.abs(tfbm(u, v, 7, 4, 15) - 0.5) * 2, f = Math.pow(fold, 10);
    const k = 0.62 + 0.5 * a;
    o.r = 0.25 * k; o.g = 0.28 * k; o.b = 0.21 * k;
    mix3(o, 0.30, 0.26, 0.2, 0.5 * smooth(0.5, 0.75, tfbm(u, v, 3, 4, 31)));
    mul(o, 1 - 0.35 * f); mix3(o, 0.33, 0.33, 0.25, Math.min(1, wart) * 0.3);
    o.h = 0.4 + 0.3 * a + 0.35 * Math.min(1, wart) - 0.25 * f; o.rough = 0.7 + 0.25 * a;
  }, 2.0),

  metal: (S) => makePBR(S, (u, v, o) => {
    const a = tfbm(u, v, 5, 6, 2), b = tfbm(u, v, 40, 3, 5);
    o.r = o.g = o.b = 0.8 + 0.2 * b;
    const rust = smooth(0.52, 0.7, a);
    mix3(o, 0.55, 0.33, 0.2, rust * 0.8);
    o.h = 0.5 + 0.2 * b - 0.15 * rust; o.rough = 0.35 + 0.5 * rust + 0.15 * b;
  }, 1.2),

  cloth: (S) => makePBR(S, (u, v, o) => {
    const wu = Math.sin(u * 160 * 6.283) * 0.5 + 0.5, wv = Math.sin(v * 160 * 6.283) * 0.5 + 0.5, a = tfbm(u, v, 5, 5, 3);
    const k = 0.75 + 0.2 * wu * wv + 0.2 * a;
    o.r = o.g = o.b = k; o.h = 0.4 + 0.3 * wu + 0.3 * wv; o.rough = 0.95;
  }, 1.5),
};

// Photographic PBR scans (ambientCG, CC0) replace the generated set for these surfaces when they load.
// procedural name -> [scan name, repeats per procedural tile]
const SCANS = { clapboard: ['siding', 1], floorPlanks: ['floor', 0.5], plaster: ['plaster', 0.6], brick: ['brick', 1], rock: ['rock', 1], weathered: ['boards', 1], ground: ['forest', 1], groundPath: ['path', 1], shingles: ['shingles', 0.8], darkWood: ['darkwood', 0.8], beam: ['beam', 0.8] };
const scanned = new Map();
export async function loadScans() {
  const urls = import.meta.glob('../assets/tex/*.webp', { eager: true, query: '?url', import: 'default' }), L = new THREE.TextureLoader(), jobs = [];
  const get = (file, srgb, rep) => L.loadAsync(urls[`../assets/tex/${file}.webp`]).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; t.repeat.set(rep, rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
  for (const [name, [scan, rep]] of Object.entries(SCANS)) { if (!urls[`../assets/tex/${scan}_c.webp`]) continue; jobs.push(Promise.all([get(scan + '_c', true, rep), get(scan + '_n', false, rep), get(scan + '_r', false, rep)]).then(([map, normalMap, roughnessMap]) => scanned.set(name, { map, normalMap, roughnessMap, scan: true })).catch(() => {})); }
  await Promise.all(jobs); return scanned.size;
}
export function pbr(name, size = 512) {
  if (scanned.has(name)) return scanned.get(name);
  if (!defs[name]) name = 'ground';
  if (!cache.has(name)) cache.set(name, defs[name](size));
  return cache.get(name);
}

// ---------- canvas-drawn textures ----------
export function canvasTex(w, h, draw, { srgb = true, repeat = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  return t;
}
function named(name, f) { if (!cache.has(name)) cache.set(name, f()); return cache.get(name); }

function leafShape(x, len, wid, serr = 0) {
  x.beginPath(); x.moveTo(0, 0);
  x.bezierCurveTo(wid, -len * 0.25, wid * 0.9, -len * 0.75, 0, -len);
  x.bezierCurveTo(-wid * 0.9, -len * 0.75, -wid, -len * 0.25, 0, 0);
  x.fill();
}
export const leafTex = (kind) => named('leaf-' + kind, () => canvasTex(512, 512, (x, W, H) => {
  const R = rng(kind.length * 97 + 5);
  x.clearRect(0, 0, W, H);
  if (kind === 'needle') {
    // drooping conifer spray
    for (let b = 0; b < 9; b++) {
      const sx = W / 2 + R.range(-60, 60), sy = 20, ang = R.range(-0.9, 0.9), L = R.range(260, 470);
      x.save(); x.translate(sx, sy); x.rotate(ang);
      x.strokeStyle = '#2b2118'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(R.range(-30, 30), L / 2, 0, L); x.stroke();
      for (let i = 0; i < 150; i++) {
        const t = R(), y = t * L, s = R() < 0.5 ? -1 : 1, nl = R.range(18, 40) * (1.1 - t * 0.5);
        const g = R.range(50, 105);
        x.strokeStyle = `rgb(${g * 0.48 | 0},${g | 0},${g * 0.5 | 0})`; x.lineWidth = R.range(2.5, 4.2);
        x.beginPath(); x.moveTo(0, y); x.lineTo(s * nl, y + nl * R.range(0.3, 0.9)); x.stroke();
      }
      x.restore();
    }
    return;
  }
  if (kind === 'fern') {
    x.translate(W / 2, H - 6);
    for (let f = 0; f < 7; f++) {
      const ang = (f - 3) * 0.36 + R.range(-0.08, 0.08), L = R.range(350, 480);
      x.save(); x.rotate(ang);
      x.strokeStyle = '#3c4a22'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -L); x.stroke();
      for (let i = 4; i < 44; i++) {
        const t = i / 44, y = -t * L, pl = 62 * Math.sin(Math.min(1, t * 1.25) * Math.PI) * (1 - t * 0.35) + 5;
        for (const s of [-1, 1]) {
          const g = R.range(85, 150);
          x.fillStyle = `rgb(${g * 0.5 | 0},${g | 0},${g * 0.28 | 0})`;
          x.save(); x.translate(0, y); x.rotate(s * 1.15); leafShape(x, pl, 6.5); x.restore();
        }
      }
      x.restore();
    }
    return;
  }
  if (kind === 'grass') {
    for (let i = 0; i < 46; i++) {
      const bx = R.range(40, W - 40), h = R.range(220, 500), lean = R.range(-110, 110), w = R.range(7, 15), g = R.range(95, 170);
      const grad = x.createLinearGradient(0, H, 0, H - h);
      grad.addColorStop(0, `rgb(${g * 0.36 | 0},${g * 0.5 | 0},${g * 0.16 | 0})`); grad.addColorStop(1, `rgb(${g * 0.72 | 0},${g | 0},${g * 0.36 | 0})`);
      x.fillStyle = grad; x.beginPath(); x.moveTo(bx - w, H);
      x.quadraticCurveTo(bx - w * 0.4 + lean * 0.3, H - h * 0.6, bx + lean, H - h);
      x.quadraticCurveTo(bx + w * 0.6 + lean * 0.3, H - h * 0.6, bx + w, H); x.fill();
    }
    return;
  }
  // broadleaf / ivy cluster: twig with many leaves
  const ivy = kind === 'ivy', n = ivy ? 60 : 85;
  x.translate(W / 2, H / 2);
  if (!ivy) {
    x.strokeStyle = '#2d241a'; x.lineCap = 'round';
    for (let i = 0; i < 6; i++) { x.lineWidth = R.range(2, 5); x.beginPath(); x.moveTo(0, 0); x.lineTo(R.range(-200, 200), R.range(-200, 200)); x.stroke(); }
  }
  for (let i = 0; i < n; i++) {
    const a = R() * 6.283, d = Math.sqrt(R()) * 205, px = Math.cos(a) * d, py = Math.sin(a) * d;
    const g = R.range(70, 150) * (0.72 + 0.4 * (1 - d / 215)), yel = R() < 0.14 ? 1.5 : 1;
    x.fillStyle = `rgb(${Math.min(255, g * 0.52 * yel) | 0},${g | 0},${g * (ivy ? 0.36 : 0.24) | 0})`;
    x.save(); x.translate(px, py); x.rotate(R() * 6.283);
    const L = R.range(44, 74), wd = L * (ivy ? 0.55 : 0.36);
    leafShape(x, L, wd);
    x.strokeStyle = 'rgba(20,35,10,0.35)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -L); x.stroke();
    x.restore();
  }
}));

export const rugTex = () => named('rug', () => canvasTex(1024, 704, (x, W, H) => {
  const R = rng(12);
  x.fillStyle = '#5c1f1c'; x.fillRect(0, 0, W, H);
  const bands = [['#1f2a3a', 26], ['#b58a4c', 34], ['#5c1f1c', 42], ['#b58a4c', 86], ['#1f2a3a', 94]];
  for (const [c, m] of bands) { x.strokeStyle = c; x.lineWidth = 8; x.strokeRect(m, m, W - 2 * m, H - 2 * m); }
  for (let i = 0; i < 40; i++) {       // border lozenges
    const t = i / 40;
    for (const [px, py] of [[110 + t * (W - 220), 64], [110 + t * (W - 220), H - 64]]) { x.fillStyle = i % 2 ? '#c9a465' : '#24435a'; x.save(); x.translate(px, py); x.rotate(Math.PI / 4); x.fillRect(-7, -7, 14, 14); x.restore(); }
  }
  for (let i = 0; i < 26; i++) { const t = i / 26; for (const px of [64, W - 64]) { x.fillStyle = i % 2 ? '#c9a465' : '#24435a'; x.save(); x.translate(px, 110 + t * (H - 220)); x.rotate(Math.PI / 4); x.fillRect(-7, -7, 14, 14); x.restore(); } }
  x.save(); x.translate(W / 2, H / 2);
  for (let r = 6; r > 0; r--) {         // central medallion
    x.fillStyle = ['#1f2a3a', '#b58a4c', '#7b2a22', '#d0b27a', '#24435a', '#5c1f1c'][r - 1];
    x.beginPath();
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, rr = r * 40 * (i % 2 ? 0.8 : 1); x.lineTo(Math.cos(a) * rr * 1.5, Math.sin(a) * rr); }
    x.closePath(); x.fill();
  }
  x.restore();
  for (const [cx, cy] of [[190, 190], [W - 190, 190], [190, H - 190], [W - 190, H - 190]]) {
    x.save(); x.translate(cx, cy);
    for (let i = 0; i < 8; i++) { x.rotate(Math.PI / 4); x.fillStyle = i % 2 ? '#b58a4c' : '#24435a'; x.beginPath(); x.ellipse(0, -36, 11, 30, 0, 0, 6.3); x.fill(); }
    x.restore();
  }
  x.fillStyle = 'rgba(74,48,34,0.3)'; x.fillRect(0, 0, W, H);
  // wear & fading
  for (let i = 0; i < 26000; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '25,18,14' : '190,170,140'},${R.range(0.03, 0.16)})`; x.fillRect(R() * W, R() * H, R.range(1, 4), 1.5); }
  for (let i = 0; i < 14; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(120,105,85,0.28)'); g.addColorStop(1, 'rgba(120,105,85,0)'); x.save(); x.translate(R() * W, R() * H); x.scale(R.range(60, 190), R.range(40, 120)); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); }
}));

export const paintingTex = () => named('painting', () => canvasTex(768, 560, (x, W, H) => {
  const R = rng(1977);
  let g = x.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, '#39465a'); g.addColorStop(0.55, '#b98e63'); g.addColorStop(1, '#e9cf96');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  g = x.createRadialGradient(W * 0.63, H * 0.5, 4, W * 0.63, H * 0.5, 260); g.addColorStop(0, 'rgba(255,238,190,0.95)'); g.addColorStop(1, 'rgba(255,220,150,0)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(${R.range(190, 250) | 0},${R.range(160, 200) | 0},${R.range(130, 170) | 0},0.16)`; x.beginPath(); x.ellipse(R() * W, R.range(30, H * 0.4), R.range(40, 150), R.range(6, 20), 0, 0, 6.3); x.fill(); }
  const ridge = (base, amp, col, seed) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 6) x.lineTo(i, base + (noise2(i * 0.006, seed, seed) - 0.5) * amp + (noise2(i * 0.03, seed, seed + 3) - 0.5) * amp * 0.25); x.lineTo(W, H); x.fill(); };
  ridge(H * 0.5, 190, '#6f7387', 3); ridge(H * 0.58, 150, '#565a63', 9); ridge(H * 0.66, 110, '#3f4a3d', 14);
  g = x.createLinearGradient(0, H * 0.7, 0, H); g.addColorStop(0, '#8fa08f'); g.addColorStop(1, '#2c3c35'); x.fillStyle = g;
  x.beginPath(); x.moveTo(W * 0.2, H); x.quadraticCurveTo(W * 0.5, H * 0.66, W * 0.66, H * 0.69); x.quadraticCurveTo(W * 0.75, H * 0.8, W * 0.95, H); x.fill(); // river
  ridge(H * 0.86, 60, '#1d2a1c', 21);
  for (let i = 0; i < 16; i++) { const tx = R() < 0.5 ? R.range(0, W * 0.25) : R.range(W * 0.8, W), th = R.range(120, 300); x.fillStyle = '#131c12'; x.beginPath(); x.moveTo(tx, H); x.lineTo(tx - th * 0.16, H); x.lineTo(tx, H - th); x.lineTo(tx + th * 0.16, H); x.fill(); }
  for (let i = 0; i < 9000; i++) { x.strokeStyle = `rgba(${R() < 0.5 ? '255,240,200' : '20,20,30'},0.05)`; x.lineWidth = R.range(1, 3); const px = R() * W, py = R() * H; x.beginPath(); x.moveTo(px, py); x.lineTo(px + R.range(-9, 9), py + R.range(-3, 3)); x.stroke(); }
  x.strokeStyle = 'rgba(40,25,10,0.14)'; x.lineWidth = 1;  // craquelure
  for (let i = 0; i < 260; i++) { let px = R() * W, py = R() * H; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += R.range(-18, 18); py += R.range(-18, 18); x.lineTo(px, py); } x.stroke(); }
}));

export const macroTex = () => named('macro', () => { const N = 256, d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = tfbm(x / N, y / N, 4, 6, 123) * 255; const i = (y * N + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } return dataTex(d, N, false); });
export const glowTex = () => named('glow', () => canvasTex(128, 128, (x) => {
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
}));
export const shaftTex = () => named('shaft', () => canvasTex(64, 256, (x) => {
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 256);
  const h = x.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(0.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)');
  x.globalCompositeOperation = 'destination-out'; x.fillStyle = h; x.fillRect(0, 0, 64, 256);
}));
export const grimeTex = () => named('grime', () => canvasTex(512, 256, (x, W, H) => {
  const R = rng(8);
  const g = x.createLinearGradient(0, H, 0, 0); g.addColorStop(0, 'rgba(48,56,30,0.85)'); g.addColorStop(0.35, 'rgba(60,62,40,0.4)'); g.addColorStop(1, 'rgba(60,60,40,0)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(0,0,0,${R.range(0.1, 0.5)})`; const px = R() * W; x.fillRect(px, R.range(0, H * 0.9), R.range(2, 22), R.range(30, 160)); }
}, { repeat: true }));
export const glassTex = () => named('glass', () => canvasTex(256, 256, (x, W, H) => {
  const R = rng(4);
  x.fillStyle = 'rgba(150,160,150,0.36)'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${R.range(120, 220) | 0},${R.range(120, 210) | 0},${R.range(100, 170) | 0},${R.range(0.03, 0.14)})`; x.beginPath(); x.ellipse(R() * W, R() * H, R.range(2, 30), R.range(2, 30), 0, 0, 6.3); x.fill(); }
  const g = x.createRadialGradient(W / 2, H / 2, 30, W / 2, H / 2, 190); g.addColorStop(0, 'rgba(90,90,70,0)'); g.addColorStop(1, 'rgba(70,70,50,0.6)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
}));
export const leafletTex = () => named('leaflet', () => canvasTex(256, 360, (x, W, H) => {
  x.fillStyle = '#d9cfb0'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#3a3226'; x.font = 'bold 26px Georgia'; x.textAlign = 'center'; x.fillText('WELCOME', W / 2, 52);
  x.fillRect(40, 66, W - 80, 2);
  for (let i = 0; i < 16; i++) x.fillRect(30, 92 + i * 15, (W - 60) * (i % 5 === 4 ? 0.6 : 1), 2.5);
}));
/** Invented, unreadable letterforms carved into the nailed-shut door. */
export const runeTex = () => named('runes', () => canvasTex(512, 128, (x, W, H) => {
  const R = rng(66); x.clearRect(0, 0, W, H); x.strokeStyle = 'rgba(16,10,6,0.9)'; x.lineWidth = 5; x.lineCap = 'square';
  for (let i = 0; i < 13; i++) {
    const cx = 34 + i * 37; x.beginPath(); x.moveTo(cx, 26); x.lineTo(cx, 102);
    for (let k = 0; k < 3; k++) { const y = R.pick([30, 48, 66, 84, 100]); x.moveTo(cx, y); x.lineTo(cx + R.pick([-13, 13]), y + R.pick([-16, 0, 16])); }
    if (R() < 0.5) { x.moveTo(cx - 12, 26); x.lineTo(cx + 12, 26); }
    x.stroke();
  }
}));
