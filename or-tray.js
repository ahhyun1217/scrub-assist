// 기구대(Mayo) 차림. 자리는 교본 그림과 공개 교육 영상을 따른다 (출처와 한계: docs/tray-layout.md)
// 왼쪽부터 거즈, 가위, 말아 놓은 수건에 고리를 걸친 겸자와 바늘집게, 핀셋, 견인기, 맨 오른쪽 메스.
// 좌표: x는 오른쪽, z는 나(스크럽) 쪽. 길이 단위는 m
import * as THREE from "three";
import { V, C, group, mesh, rbox, rod, cyl, metal, plastic, mat, cloth, scissors, hemostat, needleHolder, tweezers, scalpel, retractor, gauze, needle } from "./or-scene-kit.js";

const TOWARD = Math.PI / 2; // 손잡이가 내 쪽, 끝이 환자 쪽
const ROLL = { x0: 0.0, x1: 0.215, z: -0.17, r: 0.015 };

function trocar(color) {
  return group(rod(0.0055, V(-0.02, 0, 0), V(0.075, 0, 0), metal(0.25)), rod(0.0035, V(0.075, 0, 0), V(0.09, 0, 0), metal(0.15), 0.0006), rbox(0.035, 0.026, 0.026, plastic(color, 0.4), 0.007, -0.035, 0, 0), cyl(0.004, 0.012, plastic(0xe8ecea, 0.5), -0.03, 0.016, 0));
}
const marker = () => group(rod(0.0045, V(-0.06, 0, 0), V(0.03, 0, 0), plastic(0xf1f2ee, 0.5)), rod(0.005, V(0.03, 0, 0), V(0.065, 0, 0), plastic(0x5a3c96, 0.5)));
// 뼈막을 벗기는 납작한 기구
const elevator = () => group(rod(0.0065, V(-0.09, 0, 0), V(0.02, 0, 0), metal(0.45)), rod(0.003, V(0.02, 0, 0), V(0.07, 0, 0), metal(0.25)), rbox(0.026, 0.0025, 0.017, metal(0.2), 0.001, 0.082, 0, 0));

// 복강경 클립 어플라이어: 긴 대롱과 권총 모양 손잡이. 끝이 +x
export const clipApplier = (len = 0.3) => group(rod(0.0045, V(-0.02, 0, 0), V(len - 0.07, 0, 0), metal(0.3)), rod(0.0052, V(len - 0.07, 0, 0), V(len - 0.05, 0, 0), metal(0.2), 0.0025),
  rbox(0.05, 0.02, 0.03, plastic(0x24303a, 0.45), 0.008, -0.035, 0, 0.004), rbox(0.02, 0.014, 0.075, plastic(0x24303a, 0.45), 0.006, -0.052, 0, 0.045), rbox(0.012, 0.012, 0.055, plastic(0x3a4a55, 0.45), 0.005, -0.02, 0, 0.038), cyl(0.011, 0.012, plastic(0x2fa7c9, 0.4), -0.005, 0, 0));

export function setTray(mayo) {
  const put = (parent, obj, x, z, ry = 0, y = 0.006) => { obj.position.set(x, y, z); obj.rotation.y = ry; parent.add(obj); return obj; };
  // 고리를 수건 위에 걸치고 끝은 내 쪽으로 눕힌다. 세워서 나란히 놓아 하나씩 집을 수 있다
  const hang = (parent, obj, len, x) => {
    const ringY = ROLL.r * 2 + 0.031, tilt = Math.asin((ringY - 0.005) / (len - 0.0115));
    obj.rotation.order = "YZX"; obj.rotation.set(1.13, -TOWARD, -tilt);
    const k = len / 2 - 0.0115;
    obj.position.set(x, ringY - Math.sin(tilt) * k, ROLL.z + Math.cos(tilt) * k); parent.add(obj); return obj;
  };

  // 덮개: Blender 천 시뮬레이션 결과(tools/blender/make_tray_drape.py). 못 불러오면 평평한 덮개로 남는다
  const blue = cloth(0x3f83b5, 3, "drape"), cover = new THREE.Group(); cover.userData.live = true; mayo.add(cover);
  cover.add(rbox(0.76, 0.012, 0.52, blue, 0.006, 0, -0.008, 0), ...[-1, 1].map((s) => rbox(0.76, 0.16, 0.006, blue, 0.003, 0, -0.09, s * 0.262)));
  import("./vendor/loaders/GLTFLoader.js").then(({ GLTFLoader }) => new GLTFLoader().loadAsync("models/tray_drape.glb")).then((g) => {
    let geo = null; g.scene.traverse((m) => { if (m.isMesh) geo = m.geometry; });
    if (!geo) return;
    const both = blue.clone(); both.side = THREE.DoubleSide;
    const sheet = new THREE.Mesh(geo, both); sheet.castShadow = sheet.receiveShadow = true;
    cover.clear(); cover.add(sheet);
  }).catch(() => {});

  const base = new THREE.Group(); mayo.add(base);
  const roll = rod(ROLL.r, V(ROLL.x0, ROLL.r, ROLL.z), V(ROLL.x1, ROLL.r, ROLL.z), cloth(0x2f6f9c, 2, "drape")); base.add(roll);
  put(base, scissors(0.17), -0.062, 0.135, TOWARD); put(base, scissors(0.18), 0.002, 0.135, TOWARD);
  put(base, tweezers(0.15), 0.135, 0.13, TOWARD); put(base, tweezers(0.15), 0.16, 0.13, TOWARD);
  put(base, scalpel(), 0.352, 0.14, TOWARD);

  // 날카로운 기구를 주고받는 트레이
  const yellow = plastic(C.yellow, 0.5);
  put(base, group(rbox(0.2, 0.008, 0.11, yellow, 0.004), rbox(0.2, 0.022, 0.007, yellow, 0.003, 0, 0.009, 0.052), rbox(0.2, 0.022, 0.007, yellow, 0.003, 0, 0.009, -0.052), rbox(0.007, 0.022, 0.11, yellow, 0.003, 0.097, 0.009, 0), rbox(0.007, 0.022, 0.11, yellow, 0.003, -0.097, 0.009, 0)), -0.235, 0.14);
  const trayScalpel = put(mayo, scalpel(), -0.235, 0.14, 0, 0.014);

  const counter = group(rbox(0.13, 0.016, 0.1, plastic(C.red, 0.5), 0.006), rbox(0.115, 0.018, 0.085, mat(0xf3d9d4, { roughness: 0.9 }), 0.004, 0, 0.002, 0));
  for (let i = 0; i < 6; i += 1) { const n = needle(0.75); n.position.set(-0.038 + (i % 3) * 0.038, 0.0125, i < 3 ? -0.018 : 0.024); counter.add(n); }
  put(base, counter, 0.3, -0.19, 0, 0.008);

  const stack = []; // 거즈 더미
  for (let i = 0; i < 10; i += 1) stack.push(put(mayo, gauze(), -0.325 + Math.sin(i * 2.1) * 0.003, -0.2 + Math.cos(i * 1.7) * 0.003, 0.05 * Math.sin(i * 1.3), 0.004 + i * 0.0068));

  // 수술마다 다른 것
  const sets = { lap_chole: new THREE.Group(), fx_fixation: new THREE.Group(), open_abdomen: new THREE.Group() };
  const clamps = (s, n, holders) => {
    for (let i = 0; i < n; i += 1) hang(s, hemostat(0.15), 0.15, 0.022 + i * 0.026 + Math.floor(i / 2) * 0.01);
    for (let i = 0; i < holders; i += 1) hang(s, needleHolder(0.17), 0.17, 0.166 + i * 0.028);
  };
  clamps(sets.lap_chole, 2, 1); clamps(sets.fx_fixation, 4, 1); clamps(sets.open_abdomen, 4, 2);
  [0x2f7fd0, 0xe8ecea, 0xe8ecea].forEach((c, i) => put(sets.lap_chole, trocar(c), 0.2 + i * 0.038, 0.14, TOWARD, 0.014));
  put(sets.lap_chole, marker(), 0.085, 0.13, TOWARD);
  put(sets.fx_fixation, elevator(), 0.085, 0.13, TOWARD, 0.008);
  for (const s of [sets.fx_fixation, sets.open_abdomen]) { put(s, retractor(0.17), 0.21, 0.13, TOWARD, 0.032); put(s, retractor(0.17), 0.25, 0.13, TOWARD, 0.032); }
  for (const s of Object.values(sets)) { s.visible = false; mayo.add(s); }
  const clip = put(mayo, clipApplier(), -0.13, 0.0, 0, 0.012); clip.visible = false; clip.userData.live = true; // 수술 중 화면에서만 놓는다

  // 도구가 놓인 네모 [왼쪽, 오른쪽, 먼 쪽, 가까운 쪽]. 고리가 들려 있는 겸자는 먼 쪽으로 넉넉히
  const at = { gauze: [[-0.385, -0.265, -0.29, -0.14]], scissors: [[-0.1, 0.04, 0.035, 0.235]], forceps: [[0.112, 0.183, 0.035, 0.225]], scalpel: [[0.322, 0.385, -0.01, 0.23], [-0.34, -0.13, 0.08, 0.2]],
    clamp: [[0, 0.142, -0.25, -0.015]], holder: [[0.142, 0.225, -0.25, 0.01]] };
  const pickAt = (x, z) => Object.keys(at).find((k) => at[k].some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) ?? null;

  return { live(on) { clip.visible = on; }, clip, base, sets, stack, trayScalpel, pickAt, show(surgery) { for (const [k, s] of Object.entries(sets)) s.visible = k === surgery; } };
}
