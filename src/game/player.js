// First-person body: smoothed motion, sliding collision, head bob and footstep timing.
import * as THREE from 'three';
export class Player {
  constructor() { this.pos = new THREE.Vector3(); this.vel = new THREE.Vector2(); this.yaw = 0; this.pitch = 0; this.eye = 1.66; this.bob = 0; this.stride = 0; this.y = 0; this.onStep = () => {}; this.onBlocked = () => {}; this.shake = 0; this.speed = 0; this.tr = null; }
  /** type: 'down' | 'up' | 'through'; leaving=true eases out of the pose, false eases back into standing. */
  climb(type, leaving) { this.tr = { type, leaving, t: 0 }; }
  place(x, z, yaw, zone) { this.pos.set(x, 0, z); this.yaw = yaw; this.pitch = 0; this.vel.set(0, 0); this.y = zone.groundY(x, z); }
  update(dt, inp, zone, canMove = true) {
    this.yaw -= inp.lx; this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch - inp.ly));
    let f = canMove ? inp.f : 0, s = canMove ? inp.s : 0; const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; }
    const max = inp.run ? 4.6 : 2.5, sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const tx = (-sin * f + cos * s) * max, tz = (-cos * f - sin * s) * max;
    const k = 1 - Math.exp(-dt * (l > 0.01 ? 9 : 12)); this.vel.x += (tx - this.vel.x) * k; this.vel.y += (tz - this.vel.y) * k;
    const r = 0.32, p = this.pos; let moved = 0, hit = null;
    const steps = Math.max(1, Math.ceil(Math.hypot(this.vel.x, this.vel.y) * dt / 0.15));
    for (let i = 0; i < steps; i++) {
      const dx = this.vel.x * dt / steps, dz = this.vel.y * dt / steps;
      let b = zone.blocked(p.x + dx, p.z, r); if (!b) { p.x += dx; moved += Math.abs(dx); } else { this.vel.x *= 0.5; hit = b; }
      b = zone.blocked(p.x, p.z + dz, r); if (!b) { p.z += dz; moved += Math.abs(dz); } else { this.vel.y *= 0.5; hit = b; }
    }
    if (hit && hit !== true) this.onBlocked(hit);
    this.speed = moved / Math.max(dt, 1e-4);
    const gy = zone.groundY(p.x, p.z); this.y += (gy - this.y) * Math.min(1, dt * 12);
    this.stride += moved; const stepLen = inp.run ? 1.05 : 0.78;
    if (this.stride > stepLen) { this.stride -= stepLen; this.onStep(zone.surface(p.x, p.z), inp.run); }
    const amp = Math.min(1, this.speed / 2.5); this.bob += (amp - this.bob) * Math.min(1, dt * 8);
    this.shake = Math.max(0, this.shake - dt * 2.5); if (this.tr) { this.tr.t += dt / 0.55; if (this.tr.t >= 1 && !this.tr.leaving) this.tr = null; }
  }
  apply(camera, t) {
    const ph = this.stride / 0.78 * Math.PI, b = this.bob, sh = this.shake * this.shake;
    camera.position.set(this.pos.x + Math.cos(this.yaw) * Math.cos(ph) * 0.018 * b, this.y + this.eye + Math.abs(Math.sin(ph)) * 0.045 * b + Math.sin(t * 1.1) * 0.004, this.pos.z - Math.sin(this.yaw) * Math.cos(ph) * 0.018 * b);
    let cp = 0; if (this.tr) { const u = Math.min(1, this.tr.t), e = u * u * (3 - 2 * u), k = this.tr.leaving ? e : 1 - e, M = { down: [-0.75, -0.4, 0.15], up: [0.6, 0.45, 0.1], through: [-0.4, -0.25, 0.45] }[this.tr.type];
      camera.position.y += M[0] * k; camera.position.x += -Math.sin(this.yaw) * M[2] * k; camera.position.z += -Math.cos(this.yaw) * M[2] * k; cp = M[1] * k; }
    camera.rotation.set(this.pitch + cp + Math.sin(t * 47) * 0.03 * sh, this.yaw + Math.sin(t * 39) * 0.03 * sh, Math.cos(ph) * 0.004 * b + Math.sin(t * 53) * 0.02 * sh);
  }
}
