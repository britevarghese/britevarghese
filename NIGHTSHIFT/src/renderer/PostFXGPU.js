// WebGPU post-processing using TSL nodes: ambient occlusion, bloom, vignette, the damage flash and the busted grey,
// then the everyday grade (the film curve itself, AgX, is the renderer's tone mapping, applied after this).
// The grade's sums are the WebGL chain's (PostFX.js SpeedShader): change one, change the other.
import { pass, uniform, uv, vec2, vec3, float, length, smoothstep, mix, dot, max, pow } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { FILM_GRADE as GRADE } from './RendererManager.js';
import { ambientOcclusion } from './NodeLook.js';

// ambient occlusion by quality level (preset.ao), as PostFX.js
const AO_LEVELS = { low: { taps: 8, scale: 0.5, strength: 0.8 }, high: { taps: 12, scale: 0.5, strength: 0.85 }, ultra: { taps: 16, scale: 0.75, strength: 0.85 } };

export class PostFXGPU {
  constructor(renderer, scene, camera, preset, WGPU) {
    this.renderer = renderer;
    const Pipeline = WGPU.RenderPipeline || WGPU.PostProcessing;
    this.pipeline = new Pipeline(renderer);
    const scenePass = pass(scene, camera);
    let color = scenePass.getTextureNode('output').rgb;
    const ao = AO_LEVELS[preset.ao];
    if (ao) { this.ao = ambientOcclusion(scenePass, camera, ao); color = color.mul(this.ao.factor); }
    this.bloomNode = bloom(scenePass.getTextureNode('output'), preset.post === 'high' ? 0.7 : 0.55, 0.55, 0.82);
    this.uVig = uniform(0.35);
    this.uFlash = uniform(0);
    this.uGray = uniform(0);
    this.uSat = uniform(GRADE.sat); this.uContrast = uniform(GRADE.contrast); this.uLift = uniform(0); this.uTint = uniform(vec3(1, 1, 1));
    const d = length(uv().sub(vec2(0.5, 0.52)));
    const vig = mix(float(1), smoothstep(0.95, 0.25, d.mul(float(1).add(this.uVig))), this.uVig.mul(1.4));
    let out = color.add(this.bloomNode.rgb).mul(vig);
    out = mix(out, vec3(1.0, 0.1, 0.05).mul(dot(out, vec3(0.3, 0.5, 0.2))).mul(1.6), this.uFlash.mul(smoothstep(0.2, 0.8, d)));
    // split tone (cool shadows, warm highlights), the busted grey, then saturation, tint and contrast round mid-grey
    out = out.mul(mix(vec3(0.93, 0.98, 1.08), vec3(1.04, 1.0, 0.95), smoothstep(0.02, 0.5, dot(out, vec3(0.2126, 0.7152, 0.0722)))));
    const g = dot(out, vec3(0.299, 0.587, 0.114));
    out = mix(out, vec3(g).mul(vec3(0.9, 0.95, 1.1)), this.uGray);
    out = max(mix(vec3(g), out, this.uSat).mul(this.uTint), 0);
    out = pow(out.div(0.18), vec3(this.uContrast)).mul(0.18).add(this.uLift);
    this.pipeline.outputNode = out;
    this.preset = preset;
  }
  applyPreset(p) { this.preset = p; }
  setSize() {}
  render(dt, fx) {
    this.uFlash.value = fx.damageFlash;
    this.uGray.value = fx.busted;
    const ph = fx.photo;
    this.uSat.value = GRADE.sat * (ph ? ph.sat : 1); this.uContrast.value = GRADE.contrast * (ph ? ph.contrast : 1); this.uLift.value = ph ? ph.lift : 0;
    this.uTint.value.fromArray(ph ? ph.tint : [1, 1, 1]);
    this.uVig.value = ph ? ph.vignette : 0.35;
    this.bloomNode.strength.value = (this.preset.post === 'high' ? 0.7 : 0.55) * (fx.bloomScale ?? 1);
    this.bloomNode.threshold.value = 0.82 + 0.43 * (fx.daylight ?? 0);   // (by day, only what outshines white paint in the sun: see PostFX)
    this.ao?.update(this.renderer);
    this.pipeline.render();
  }
  dispose() { this.pipeline.dispose?.(); this.ao?.dispose(); }
}
