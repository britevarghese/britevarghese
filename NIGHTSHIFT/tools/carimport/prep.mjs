// A model's own oddities put right before the importer reads it: what its author called things, what they painted on, lamps that glow by themselves.
import { weldPrimitive, simplifyPrimitive } from '@gltf-transform/functions'; import { MeshoptSimplifier } from 'meshoptimizer'; await MeshoptSimplifier.ready;
// (a part nobody looks at closely: the insides of the lamps, under the floor)
const thin = (doc, name, ratio, error) => { for (const me of doc.getRoot().listMeshes()) for (const p of me.listPrimitives()) if (name.test(p.getMaterial()?.getName() || '')) { weldPrimitive(p); simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio, error }); } };
export const PREP = {
  // (MB_Mahesh's Thar: every panel a material of its own with a painted picture, red where it's red; numbered names)
  kl_thar: (doc) => {
    const M = (n) => doc.getRoot().listMaterials().find((m) => m.getName() === `aiStandardSurface${n}SG`), plain = (n, name, rgb, metal, rough) => { const m = M(n); if (!m) return; m.setName(name).setBaseColorTexture(null).setMetallicRoughnessTexture(null).setNormalTexture(null).setOcclusionTexture(null).setEmissiveTexture(null).setEmissiveFactor([0, 0, 0]).setBaseColorFactor([...rgb, 1]).setMetallicFactor(metal).setRoughnessFactor(rough); };
    const paint = M(43); for (const n of [1, 2, 44, 21, 33, 4]) for (const me of doc.getRoot().listMeshes()) for (const p of me.listPrimitives()) if (p.getMaterial() === M(n)) p.setMaterial(paint);
    plain(43, 'car_paint', [0.52, 0.02, 0.02], 0.3, 0.35); plain(3, 'arch_liner', [0.012, 0.012, 0.013], 0, 0.9); for (const n of [45, 46]) plain(n, 'floor_carpet' + n, [0.02, 0.02, 0.022], 0, 0.95);
    for (const [n, w] of [[25, 'hardtop'], [31, 'chassis'], [6, 'bumper_corner'], [26, 'trim26'], [22, 'trim22'], [35, 'trim35'], [19, 'trim19'], [15, 'trim15']]) plain(n, w, n === 25 ? [0.014, 0.014, 0.015] : [0.02, 0.02, 0.021], 0, n === 25 ? 0.7 : 0.75);
    plain(38, 'tyre_rubber', [0.017, 0.017, 0.018], 0, 0.9); plain(39, 'rim_alloy', [0.56, 0.57, 0.58], 0.9, 0.32); plain(8, 'headlight', [0.9, 0.9, 0.88], 0.1, 0.15); plain(9, 'headlight_ring', [0.8, 0.8, 0.8], 0.6, 0.2); plain(42, 'taillight', [0.55, 0.01, 0.01], 0, 0.25); for (const me of doc.getRoot().listMeshes()) for (const p of me.listPrimitives()) if (p.getMaterial() === M(37)) p.setMaterial(doc.getRoot().listMaterials().find((m) => m.getName() === 'taillight'));   // (its lamps' covers were white, lit from within)
    plain(11, 'lamp_white11', [0.75, 0.75, 0.73], 0.1, 0.2); plain(13, 'lamp_white13', [0.75, 0.75, 0.73], 0.1, 0.2);
    thin(doc, /Surface(10|12|14|7|16)SG|lamp_white|reverse_lens|headlight/, 0.12, 0.02); thin(doc, /Surface(30|29|17)SG/, 0.3, 0.01); thin(doc, /rim_alloy/, 0.28, 0.004); thin(doc, /tyre_rubber/, 0.75, 0.002);
    const g = M(41); g.setName('window_glass').setBaseColorTexture(null).setMetallicRoughnessTexture(null);
  },
};
