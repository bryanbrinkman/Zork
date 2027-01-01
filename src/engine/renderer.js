// Renderer, post-processing chain and quality tiers.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import * as PP from 'postprocessing';
import { setAnisotropy } from './textures.js';
import { store } from './store.js';

export const QUALITY = {
  low: { scale: 0.75, maxDpr: 1.25, shadow: 1024, ao: false, bloom: false, rays: true, msaa: 0, grass: 0.3, trees: 0.6, post: true },
  medium: { scale: 1, maxDpr: 1.5, shadow: 2048, ao: false, bloom: true, rays: true, msaa: 2, grass: 0.6, trees: 0.85, post: true },
  high: { scale: 1, maxDpr: 2, shadow: 4096, ao: true, bloom: true, rays: true, msaa: 4, grass: 1, trees: 1, post: true },
};
export function pickQuality() {
  // the choice is also carried in window.name, which survives a reload even where storage is unavailable
  let named = null; try { named = (/gue-q=(\w+)/.exec(window.name || '') || [])[1]; } catch { /* ignore */ }
  const q = new URLSearchParams(location.search).get('q') || named || store.get('gue-quality');
  if (q && QUALITY[q]) return q;
  const coarse = matchMedia('(pointer:coarse)').matches;
  return coarse ? 'low' : (navigator.hardwareConcurrency || 4) >= 8 ? 'high' : 'medium';
}

const RaysShader = {
  uniforms: { tDiffuse: { value: null }, sun: { value: new THREE.Vector2(0.5, 0.5) }, amount: { value: 0 }, tint: { value: new THREE.Color(1, 0.86, 0.62) }, thresh: { value: 2.2 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 sun; uniform float amount; uniform vec3 tint; uniform float thresh; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      if (amount > 0.001) { const int N = 36; vec2 d = (vUv - sun) / float(N) * 0.85; vec2 p = vUv; float w = 1.0; vec3 acc = vec3(0.);
        float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5453); p -= d * j;
        for (int i = 0; i < N; i++) { p -= d; vec3 s = texture2D(tDiffuse, clamp(p, 0., 1.)).rgb; float l = max(s.r, max(s.g, s.b));
          acc += min(s, vec3(12.)) * smoothstep(thresh, thresh * 2.5, l) * w; w *= 0.955; }
        c.rgb += acc / float(N) * amount * tint; }
      gl_FragColor = c; }`,
};
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, vig: { value: 0.55 }, grain: { value: 0.035 }, hurt: { value: 0 }, warm: { value: 0 }, sat: { value: 1.05 } },
  vertexShader: RaysShader.vertexShader,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vig, grain, hurt, warm, sat; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 q = vUv - 0.5; float r = dot(q, q);
      c.rgb *= mix(1.0, smoothstep(0.62, 0.08, r), vig);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114)); c.rgb = mix(vec3(l), c.rgb, sat);
      c.rgb = mix(c.rgb, c.rgb * vec3(1.06, 1.0, 0.92), warm);
      c.rgb = mix(c.rgb, vec3(0.5, 0.02, 0.01) * (l + 0.25), hurt * smoothstep(0.02, 0.4, r + 0.08));
      float n = fract(sin(dot(gl_FragCoord.xy + time * 61.7, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      c.rgb += n * grain; gl_FragColor = c; }`,
};

class ExposeEffect extends PP.Effect { constructor() { super('Expose', 'uniform float e; void mainImage(const in vec4 i, const in vec2 uv, out vec4 o){ o = vec4(i.rgb * e, i.a); }', { uniforms: new Map([['e', new THREE.Uniform(1)]]) }); } }
class GradeEffect extends PP.Effect { constructor() { super('Grade', `uniform float sat, warm, hurt; void mainImage(const in vec4 i, const in vec2 uv, out vec4 o){ vec3 c = i.rgb; vec2 q = uv - 0.5; float r = dot(q, q);
  float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, sat); c = mix(c, c * vec3(1.06, 1.0, 0.92), warm);
  c = mix(c, vec3(0.5, 0.02, 0.01) * (l + 0.25), hurt * smoothstep(0.02, 0.4, r + 0.08)); o = vec4(c, i.a); }`, { uniforms: new Map([['sat', new THREE.Uniform(1.05)], ['warm', new THREE.Uniform(0)], ['hurt', new THREE.Uniform(0)]]) }); } }

export class Gfx {
  constructor(container, qualityName) {
    this.qName = qualityName; this.q = QUALITY[qualityName];
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1;
    r.outputColorSpace = THREE.SRGBColorSpace;
    container.prepend(r.domElement);
    setAnisotropy(Math.min(8, r.capabilities.getMaxAnisotropy()));
    this.camera = new THREE.PerspectiveCamera(68, 1, 0.06, 420);
    this.camera.rotation.order = 'YXZ';
    this.container = container; this.scene = null;
    this._sunV = new THREE.Vector3(); this.dyn = 1; this.fps = 0; this._ft = []; this._last = performance.now(); this.autoScale = new URLSearchParams(location.search).get('dyn') !== '0';
    this.usePP = new URLSearchParams(location.search).get('post') !== 'legacy';
    if (this.usePP) this._buildPP(); else this._build();
    addEventListener('resize', () => this.resize());
  }
  _build() {
    const q = this.q, r = this.renderer;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.msaa });
    const c = this.composer = new EffectComposer(r, rt);
    this.renderPass = new RenderPass(new THREE.Scene(), this.camera); c.addPass(this.renderPass);
    if (q.ao) {
      const ao = this.ao = new GTAOPass(new THREE.Scene(), this.camera, 4, 4);
      ao.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1.4, thickness: 1.2, scale: 1.15, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
      ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
      ao.blendIntensity = 0.9;
      // alpha-tested foliage would occlude as solid quads: hide it for the AO pre-pass
      const ov = ao.overrideVisibility.bind(ao);
      ao.overrideVisibility = function () { ov(); const cache = this._visibilityCache; this.scene.traverse((o) => { if (o.userData.noAO && o.visible) { cache.set(o, true); o.visible = false; } }); };
      c.addPass(ao);
    }
    this.rays = new ShaderPass(RaysShader); this.rays.enabled = q.rays; c.addPass(this.rays);
    if (q.bloom) { this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.7, 1.1); c.addPass(this.bloom); }
    c.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader); c.addPass(this.grade);
    this.resize();
  }
  _buildPP() {
    const q = this.q, r = this.renderer; r.toneMapping = THREE.NoToneMapping;
    const c = this.composer = new PP.EffectComposer(r, { frameBufferType: THREE.HalfFloatType, multisampling: q.msaa });
    const stub = new THREE.Scene(); c.addPass(new PP.RenderPass(stub, this.camera));
    const fx = [];
    if (q.ao) {
      const np = this.normalPass = new PP.NormalPass(stub, this.camera), base = np.render.bind(np), hidden = [];
      np.render = (...a) => { hidden.length = 0; this.scene?.traverse((o) => { if (o.visible && (o.userData.noAO || o.isPoints || o.isSprite)) { hidden.push(o); o.visible = false; } }); base(...a); for (const o of hidden) o.visible = true; };
      c.addPass(np);
      this.ssao = new PP.SSAOEffect(this.camera, np.texture, { blendFunction: PP.BlendFunction.MULTIPLY, samples: 11, rings: 5, worldDistanceThreshold: 40, worldDistanceFalloff: 10, worldProximityThreshold: 0.6, worldProximityFalloff: 0.3, luminanceInfluence: 0.55, radius: 0.09, intensity: 2.4, bias: 0.03, resolutionScale: 0.5 });
      fx.push(this.ssao);
    }
    if (q.rays) {
      this.sunDisc = new THREE.Mesh(new THREE.SphereGeometry(14, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, depthWrite: false, fog: false })); this.sunDisc.frustumCulled = false; this.sunDisc.matrixAutoUpdate = true;
      this.godrays = new PP.GodRaysEffect(this.camera, this.sunDisc, { height: this.qName === 'low' ? 200 : 360, kernelSize: PP.KernelSize.SMALL, density: 0.96, decay: 0.93, weight: 0.4, exposure: 0.58, samples: this.qName === 'low' ? 24 : 48, clampMax: 1, blur: true }); fx.push(this.godrays);
    }
    if (q.bloom) { this.bloomFx = new PP.BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.0, luminanceSmoothing: 0.35, intensity: 0.6, radius: 0.72 }); fx.push(this.bloomFx); }
    this.expose = new ExposeEffect(); this.gradeFx = new GradeEffect();
    this.vigFx = new PP.VignetteEffect({ offset: 0.32, darkness: 0.5 }); this.noiseFx = new PP.NoiseEffect({ blendFunction: PP.BlendFunction.OVERLAY, premultiply: false }); this.noiseFx.blendMode.opacity.value = 0.06;
    fx.push(this.expose, new PP.ToneMappingEffect({ mode: PP.ToneMappingMode.ACES_FILMIC }), this.gradeFx, this.vigFx, this.noiseFx);
    c.addPass(new PP.EffectPass(this.camera, ...fx));
    if (q.msaa === 0 && this.qName !== 'low') c.addPass(new PP.EffectPass(this.camera, new PP.SMAAEffect()));
    // same handle the game uses for the damage flash in either chain
    this.grade = { uniforms: { hurt: this.gradeFx.uniforms.get('hurt'), grain: { get value() { return 0; }, set value(v) { } } } };
    this.resize();
  }
  setScene(scene) {
    this.scene = scene; if (this.usePP) { this.composer.setMainScene(scene); return; } this.renderPass.scene = scene; if (this.ao) this.ao.scene = scene;
  }
  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, this.q.maxDpr) * this.q.scale * this.dyn;
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false);
    if (this.usePP) this.composer.setSize(w, h); else { this.composer.setPixelRatio(dpr); this.composer.setSize(w, h); }
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  /** env: { sunDir?:Vector3 (world), rays:number, bloom:number, exposure:number, ao:number } */
  /** Tracks frame time and trades resolution for smoothness when the device is struggling. */
  _pace() {
    const now = performance.now(), ms = now - this._last; this._last = now; if (ms > 400) { this._ft.length = 0; return; }   // tab was hidden, loading, or not real-time
    this._ft.push(ms); if (this._ft.length < 40) return;
    const avg = this._ft.reduce((a, b) => a + b, 0) / this._ft.length; this._ft.length = 0; this.fps = Math.round(1000 / avg);
    if (!this.autoScale) return; const before = this.dyn;
    if (avg > 25 && this.dyn > 0.5) this.dyn = Math.max(0.5, this.dyn - (avg > 40 ? 0.15 : 0.08)); else if (avg < 14.5 && this.dyn < 1) this.dyn = Math.min(1, this.dyn + 0.05);
    if (this.dyn !== before) this.resize();
  }
  render(time, env = {}) {
    this._pace();
    if (this.usePP) {
      this.expose.uniforms.get('e').value = env.exposure ?? 1; const u = this.gradeFx.uniforms; u.get('sat').value = env.sat ?? 1.05; u.get('warm').value = env.warm ?? 0;
      if (this.bloomFx) this.bloomFx.intensity = (env.bloom ?? 0.22) * 3.2;
      if (this.ssao) this.ssao.blendMode.opacity.value = env.ao ?? 0.9;
      if (this.godrays) { const on = !!(env.sunDir && env.rays); this.godrays.blendMode.opacity.value = on ? Math.min(1, env.rays * 2.6) : 0; if (on) { if (this.sunDisc.parent !== this.scene) this.scene.add(this.sunDisc); this.sunDisc.position.copy(env.sunDir).multiplyScalar(340).add(this.camera.position); } else if (this.sunDisc.parent) this.sunDisc.parent.remove(this.sunDisc); }
      this.composer.render(); return;
    }
    const g = this.grade.uniforms; g.time.value = time;
    this.renderer.toneMappingExposure = env.exposure ?? 1; g.sat.value = env.sat ?? 1.05; g.warm.value = env.warm ?? 0;
    if (this.bloom) this.bloom.strength = env.bloom ?? 0.22;
    if (this.ao) this.ao.blendIntensity = env.ao ?? 0.9;
    let amt = 0;
    if (this.q.rays && env.sunDir && env.rays) {
      const v = this._sunV.copy(env.sunDir).multiplyScalar(300).add(this.camera.position).project(this.camera);
      const facing = this._sunV.copy(env.sunDir).dot(this.camera.getWorldDirection(new THREE.Vector3()));
      if (facing > 0) { this.rays.uniforms.sun.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5); amt = env.rays * THREE.MathUtils.smoothstep(facing, 0.15, 0.7); }
    }
    this.rays.uniforms.amount.value = amt; this.rays.enabled = amt > 0.001;
    this.composer.render();
  }
}
