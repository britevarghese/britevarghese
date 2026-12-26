// The kinds of drawing that turn up in the middle of play and not before: a shadow cast by something with leaves or a fringe, by somebody with a
// skeleton, by a crowd of the same thing; a line of speech over a truck. The graphics card builds a shader for each the first time it is
// drawn, and the picture waits for it: a truck pulling up with its driver, talking, was four of them, one after another. One of each stands
// by the truck, a speck, while the first pictures are drawn behind the loading screen (Renderer.firstDraws), and then goes; what was built stays.
import * as THREE from 'three';

let kept = null;                                       // (their materials: let go of, their shaders would be too)

/** The specks, at a point (THREE.Vector3): add it to the scene, and take it out again after the first pictures. */
export function kinds(at) {
  const g = new THREE.Group(); g.name = 'kinds'; g.position.copy(at); kept = [];
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.colorSpace = THREE.SRGBColorSpace; white.needsUpdate = true;
  const speck = () => {
    const q = new THREE.BufferGeometry(), S = 0.002;
    q.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, S, 0, 0, 0, S, 0], 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
    q.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Array(12).fill(0), 4)); q.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
    return q;
  };
  for (const side of [THREE.FrontSide, THREE.DoubleSide]) for (const fringe of [false, true]) for (const how of ['plain', 'skin', 'many']) {
    const m = new THREE.MeshBasicMaterial({ side, colorWrite: false, depthWrite: false, ...(fringe ? { map: white, alphaTest: 0.5 } : {}) }); kept.push(m);
    let o;
    if (how === 'skin') { const bone = new THREE.Bone(); o = new THREE.SkinnedMesh(speck(), m); o.add(bone); o.bind(new THREE.Skeleton([bone])); } else if (how === 'many') { o = new THREE.InstancedMesh(speck(), m, 1); o.setMatrixAt(0, new THREE.Matrix4()); } else o = new THREE.Mesh(speck(), m);
    o.castShadow = true; o.frustumCulled = false; g.add(o);
  }
  const say = new THREE.Sprite(new THREE.SpriteMaterial({ map: white, depthTest: false, transparent: true, opacity: 0.01 })); say.scale.setScalar(0.01); say.frustumCulled = false; kept.push(say.material); g.add(say);
  return g;
}
