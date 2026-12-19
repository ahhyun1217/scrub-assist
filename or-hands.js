// 화면 아래에 보이는 내 두 손 (1인칭). 스크럽 자세대로 손은 가슴과 허리 사이에 둔다.
// 손 모델은 tools/blender/make_models.py로 만든 hand.glb: 손바닥이 +y, 손끝이 +z인 오른손
import * as THREE from "three";
import { clipApplier } from "./or-tray.js";
import { V, C, cloth, latex, scissors, scalpel, gauze, hemostat, needleHolder, tweezers, ease, smooth } from "./or-scene-kit.js";

// 주름 잡힌 소매. 손목(z=0)에서 팔꿈치(-z)로 갈수록 굵어진다
function sleeve() {
  const n = 28, m = 26, len = 0.34, g = new THREE.CylinderGeometry(1, 1, len, n, m, true), p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const t = (len / 2 - p.getY(i)) / len, a = Math.atan2(p.getZ(i), p.getX(i));
    const fold = Math.sin(t * 34 + Math.sin(a * 2) * 1.6) * 0.0022 * smooth(0.05, 0.25, t) + Math.sin(a * 5 + t * 9) * 0.0016;
    const r = 0.031 + 0.021 * smooth(0, 0.9, t) + fold;
    p.setXYZ(i, Math.cos(a) * r, p.getY(i), Math.sin(a) * r * 0.9);
  }
  g.rotateX(Math.PI / 2); g.translate(0, 0, -len / 2 - 0.03); g.computeVertexNormals();
  const mat = cloth(C.gown, 2).clone(); mat.side = THREE.DoubleSide;
  return new THREE.Mesh(g, mat);
}

const TOOLS = { scissors: () => scissors(0.16), scalpel, gauze: () => gauze(false, 0.08), clamp: () => hemostat(0.15), holder: () => needleHolder(0.16), forceps: () => tweezers(0.15), clip: () => { const g = clipApplier(0.28); g.position.x = -0.06; return g; } };
const SHOULDER = V(0.2, -0.3, 0.04), SLEEVE = 0.34, UP = V(0, 1, 0);

export function makeHands(camera, { calm = false } = {}) {
  const root = new THREE.Group(); root.visible = false; camera.add(root);
  const hands = [-1, 1].map((side) => {
    const g = new THREE.Group(), body = new THREE.Group(); body.scale.x = side; // 왼손은 오른손을 뒤집은 것
    const arm = sleeve(); body.add(arm); g.add(body); g.rotation.order = "YXZ"; root.add(g);
    return { side, g, body, arm };
  });
  const right = hands[1];
  const held = new THREE.Group(); held.position.set(0, 0.034, 0.075); right.body.add(held);
  import("./vendor/loaders/GLTFLoader.js").then(({ GLTFLoader }) => new GLTFLoader().loadAsync("models/hand.glb")).then((f) => {
    let geo = null; f.scene.traverse((m) => { if (m.isMesh) geo = m.geometry; });
    if (!geo) return;
    for (const h of hands) h.body.add(new THREE.Mesh(geo, latex()));
    root.visible = on; ready = true;
  }).catch(() => {}); // 못 불러오면 손 없이 진행

  let on = false, ready = false, time = 0, act = null, low = 0;
  let aim = null, task = null, follow = 0; // aim: 마우스가 가리키는 곳, task: 도구를 집어 건네는 중
  const tip = V(0, -0.2, -0.6), flip = { v: 0 };
  const hold = (tool) => { held.clear(); if (TOOLS[tool]) held.add(TOOLS[tool]()); };
  const depth = 0.56;

  // 손끝을 카메라 기준 tip에 두고, 팔은 어깨에서 뻗어 나온 것처럼 놓는다. turn 0: 손바닥 아래, 1: 위
  const z = V(0, 0, 0), y = V(0, 0, 0), x = V(0, 0, 0), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), spin = new THREE.Quaternion(), wrist = V(0, 0, 0);
  function reachTo(k, turn) {
    z.copy(tip).sub(SHOULDER).normalize();
    y.copy(UP).addScaledVector(z, -UP.dot(z)).normalize().negate(); x.crossVectors(y, z);
    q.setFromRotationMatrix(m4.makeBasis(x, y, z)).multiply(spin.setFromAxisAngle(V(0, 0, 1), Math.PI * turn));
    wrist.copy(tip).addScaledVector(z, -0.15);
    right.g.quaternion.slerp(q, k); right.g.position.lerp(wrist, k);
    right.arm.scale.z = 1 + k * Math.max(0, wrist.distanceTo(SHOULDER) / SLEEVE - 1);
  }

  function update(dt, pitch) {
    if (!root.visible) return;
    time += dt;
    const halfH = depth * Math.tan((camera.fov * Math.PI) / 360), halfW = halfH * camera.aspect, tall = camera.aspect < 1;
    // 아래(기구대, 바닥)를 볼 때는 손을 내려 가리지 않는다
    const want = smooth(0.42, 0.62, -pitch);
    low += (want - low) * (calm ? 1 : 1 - Math.exp(-dt * 6));
    let k = 0;
    if (act) { act.t += dt; k = act.t < 0.45 ? ease(act.t / 0.45) : act.t < 1.1 ? 1 : 1 - ease(Math.min(1, (act.t - 1.1) / 0.5)); if (act.t > 1.6) { act = null; held.clear(); } }
    for (const { side, g } of hands) {
      const give = side > 0 ? k : 0, sway = calm ? 0 : 1;
      const px = side * Math.min(0.31, halfW * 0.6) * (1 - give * 0.45);
      const py = halfH * (tall ? -0.15 : -0.42) + Math.sin(time * 1.4 + side) * 0.004 * sway - low * (1 - give) * halfH * 0.75 + give * 0.05;
      g.position.set(px + Math.sin(time * 0.9 + side * 2) * 0.003 * sway, py, -depth + 0.06 - give * 0.12);
      // 평소에는 손등이 위로, 손끝은 앞쪽 안으로. 건넬 때는 손바닥이 위로 돌아간다
      g.rotation.set(-0.32 + give * 0.12, Math.PI + side * (0.5 - give * 0.2), side * (-2.6 * (1 - give) + 0.1 * give) + Math.sin(time * 1.1 + side) * 0.02 * sway);
    }
    right.arm.scale.z = 1;
    const goal = V(0, 0, 0); let turn = 0;
    if (task) {
      task.t += dt * (calm ? 4 : 1);
      const t = task.t, from = camera.worldToLocal(goal.copy(task.from)), to = camera.worldToLocal(task.to().add(V(0, 0.07, 0.06)));
      if (t > 0.38 && !held.children.length) hold(task.tool);
      const go = ease(Math.min(1, Math.max(0, (t - 0.45) / 0.75)));
      from.lerp(to, go); from.y += Math.sin(go * Math.PI) * 0.06; turn = ease(Math.min(1, Math.max(0, (t - 0.42) / 0.45)));
      if (t > 1.25 && task.done) { const f = task.done; task.done = null; f(); }
      if (t > 1.75) { task = null; aim = null; held.clear(); }
    } else if (aim) camera.worldToLocal(goal.copy(aim)).add(V(0, 0.035, 0.02));
    const active = Boolean(task || aim);
    follow += ((active ? 1 : 0) - follow) * (calm ? 1 : 1 - Math.exp(-dt * 9));
    if (active) tip.lerp(goal, calm ? 1 : 1 - Math.exp(-dt * (task ? 14 : 18)));
    if (follow > 0.01) reachTo(follow, turn);
  }
  return {
    update,
    get busy() { return Boolean(task); },
    show(v) { on = v; root.visible = v && ready; if (!v) { act = task = aim = null; held.clear(); } },
    // 마우스가 가리키는 방 안의 점으로 오른손을 뻗는다. null이면 제자리로
    aim(p) { if (!task) aim = p; },
    // 기구대의 도구를 집어 집도의 손까지 옮긴다
    carry(tool, from, to, done) {
      if (task) return;
      if (!root.visible) { done(); return; }
      act = null; held.clear(); task = { tool, from, to, done, t: 0 };
    },
    // 고른 행동이 건네는 것이면 오른손을 내민다. tool: scissors | scalpel | gauze | clamp | holder | forceps | 없음
    give(tool) { if (task) return; hold(tool); if (!calm) act = { t: 0 }; else held.clear(); },
  };
}
