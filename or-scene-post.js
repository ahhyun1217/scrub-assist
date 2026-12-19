// 후처리: 접촉 그림자(GTAO), 무영등 번짐(bloom), 색 출력. 은은하게만 쓴다.
import * as THREE from "three";
import { EffectComposer } from "./vendor/postprocessing/EffectComposer.js";
import { RenderPass } from "./vendor/postprocessing/RenderPass.js";
import { GTAOPass } from "./vendor/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "./vendor/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "./vendor/postprocessing/OutputPass.js";

export function makePost(renderer, scene, camera) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, 4, 4, undefined, { radius: 0.22, distanceExponent: 1.4, thickness: 1.2, scale: 1.15, samples: 8 }, { lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 6 });
  ao.blendIntensity = 0.9;
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.12, 0.35, 2.6);
  composer.addPass(ao); composer.addPass(bloom); composer.addPass(new OutputPass());
  return {
    ao, bloom,
    // 접촉 그림자는 절반 해상도로 계산한다 (전체 해상도는 프레임의 대부분을 먹는다)
    setSize(w, h, pr) { composer.setPixelRatio(pr); composer.setSize(w, h); ao.setSize(Math.ceil(w * pr * 0.45), Math.ceil(h * pr * 0.45)); },
    render() { composer.render(); },
  };
}
