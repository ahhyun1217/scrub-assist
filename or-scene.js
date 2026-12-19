// 1인칭 3D 수술실 장면. 스크럽 간호사의 눈높이에서 본다.
// 기구와 방은 코드로 조립했다 (or-scene-kit.js). 사람은 Microsoft Rocketbox(MIT)를 줄여 쓴다.
// 화면 글자와 동그라미는 or.js가 그리고, 여기서는 물체와 위치만 알려 준다.
import * as THREE from "three";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";
import {
  V, C, clamp, ease, smooth, textures, mat, metal, plastic, cloth, glow, mesh, rbox, ball, cyl, group, noShadow, setRod, rod, tube,
  scissors, hemostat, needleHolder, gold, latex, skinMat, tweezers, scalpel, needle, drill, gauze, lapSponge, retractor, balfour, exFix,
  person, useModels, livePeople, bake, ivPole, anesthesiaMachine, esuCart, suctionStand, stool, kickBucket, wallClock,
} from "./or-scene-kit.js";
import { setTray } from "./or-tray.js";
import { makeHands } from "./or-hands.js";

const EYE = V(0, 1.62, 0.42);
const TABLE_Z = -0.72, TOP = 0.985; // 수술대 가운데 z, 매트 윗면 높이
const NOTE = "가상 환자 (실제 값 아님)";

/* ---------- 모니터 그림 ---------- */

// v: { hr, sys, dia, spo2, alarm 0..1 }
function drawVitals(ctx, t, v) {
  const { width: w, height: h } = ctx.canvas;
  const warn = v.alarm > 0.5;
  ctx.fillStyle = "#06110f"; ctx.fillRect(0, 0, w, h);
  const line = (y, color, f, speed = 0.9) => {
    ctx.strokeStyle = color; ctx.lineWidth = h / 96; ctx.beginPath();
    for (let x = 0; x <= w * 0.66; x += 4) ctx.lineTo(x, y - f(((x / w) * 7 * (v.hr / 72) + t * speed * (v.hr / 72)) % 1) * (h / 384));
    ctx.stroke();
  };
  const hrColor = warn ? "#ffd23c" : "#6fe08a", bpColor = warn ? "#ff5a4f" : "#f2a65a";
  line(h * 0.22, hrColor, (p) => (p > 0.42 && p < 0.47 ? 58 : p >= 0.47 && p < 0.52 ? -18 : p > 0.7 && p < 0.82 ? 8 : 0));
  line(h * 0.5, bpColor, (p) => (p < 0.25 ? Math.sin(p * 2 * Math.PI) * 34 : Math.exp(-(p - 0.25) * 4) * 34 * 0.9) * (v.sys / 118));
  line(h * 0.76, "#62c6f2", (p) => Math.sin(p * Math.PI) * 26);
  const num = (label, text, y, color, size = 0.15) => {
    ctx.fillStyle = color; ctx.font = `600 ${h * 0.05}px system-ui`; ctx.fillText(label, w * 0.69, y - h * size * 0.82);
    ctx.font = `bold ${h * size}px system-ui`; ctx.fillText(text, w * 0.69, y);
  };
  num("심박", String(Math.round(v.hr)), h * 0.27, hrColor);
  num("혈압", `${Math.round(v.sys)}/${Math.round(v.dia)}`, h * 0.56, bpColor, 0.115);
  num("산소포화도", String(Math.round(v.spo2)), h * 0.83, "#62c6f2");
  if (warn) {
    const on = Math.sin(t * 7) > 0;
    ctx.strokeStyle = on ? "#ff4d42" : "#7a1d18"; ctx.lineWidth = h * 0.03; ctx.strokeRect(0, 0, w, h);
    ctx.fillStyle = on ? "#ff4d42" : "#a8302a"; ctx.fillRect(w * 0.3, h * 0.015, w * 0.4, h * 0.085);
    ctx.fillStyle = "#fff"; ctx.font = `bold ${h * 0.058}px system-ui`; ctx.textAlign = "center"; ctx.fillText("혈압 낮음 · 심박 높음", w * 0.5, h * 0.08); ctx.textAlign = "left";
  }
  ctx.font = `${h * 0.055}px system-ui`; ctx.fillStyle = "#9fb8b0"; ctx.fillText(NOTE, w * 0.03, h - h * 0.04);
}
function drawScope(ctx, t, fog, bleed, bile = 0, sew = 0) {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = "#050c0b"; ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath(); ctx.arc(w / 2, h / 2, h * 0.47, 0, 7); ctx.clip();
  const bg = ctx.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h / 2, h * 0.5);
  bg.addColorStop(0, "#e2a089"); bg.addColorStop(0.6, "#b05a4a"); bg.addColorStop(1, "#58201d");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#8a3b2e"; ctx.beginPath(); ctx.ellipse(w * 0.36, h * 0.3, 140, 78, -0.3, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(255,220,200,.18)"; ctx.beginPath(); ctx.ellipse(w * 0.33, h * 0.25, 90, 22, -0.3, 0, 7); ctx.fill();
  ctx.fillStyle = "#8ea45c"; ctx.beginPath(); ctx.ellipse(w * 0.54, h * 0.46, 46, 78, 0.6, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.3)"; ctx.beginPath(); ctx.ellipse(w * 0.55, h * 0.38, 11, 26, 0.6, 0, 7); ctx.fill();
  ctx.lineCap = "round";
  const dx = Math.sin(t * 1.3) * 7;
  for (const [x0, x1, y1, c] of [[0.88, 0.62, 0.6, "#d8dde0"], [0.1, 0.42, 0.62, "#c3c9cc"]]) {
    ctx.strokeStyle = c; ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(w * x0, h * 0.92); ctx.lineTo(w * x1 + dx, h * y1 + dx * 0.4); ctx.stroke();
  }
  if (bleed > 0.01) { // 아래에서 차오르는 피
    const top = h * (1.02 - bleed * 0.62);
    ctx.fillStyle = `rgba(122,12,18,${0.55 + bleed * 0.4})`; ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) ctx.lineTo(x, top + Math.sin(x * 0.02 + t * 2) * 7 + Math.sin(x * 0.045 - t * 1.3) * 4);
    ctx.lineTo(w, h); ctx.fill();
    ctx.fillStyle = `rgba(150,16,22,${bleed * 0.16})`; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,190,180,.25)"; ctx.fillRect(0, top + 6, w, 3);
  }
  if (bile > 0.01) { // 간 아래에 고이는 누런 초록 액체
    const top = h * (1.0 - bile * 0.5);
    ctx.fillStyle = `rgba(150,160,28,${0.5 + bile * 0.38})`; ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) ctx.lineTo(x, top + Math.sin(x * 0.02 + t * 1.6) * 6 + Math.sin(x * 0.05 - t) * 3);
    ctx.lineTo(w, h); ctx.fill();
    ctx.fillStyle = `rgba(196,200,60,${bile * 0.55})`; ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.6, 60 * bile, 22 * bile, 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(255,255,210,.3)"; ctx.fillRect(0, top + 5, w, 3);
  }
  if (sew > 0.3) { // 봉합: 굽은 바늘과 실
    const a = t * 1.5;
    ctx.strokeStyle = "#eef2f4"; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(w * 0.52, h * 0.5, 26, a, a + 3.6); ctx.stroke();
    ctx.strokeStyle = "#4a35a8"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w * 0.52 + Math.cos(a) * 26, h * 0.5 + Math.sin(a) * 26); ctx.bezierCurveTo(w * 0.6, h * 0.3, w * 0.7, h * 0.55, w * 0.78, h * 0.4); ctx.stroke();
  }
  if (fog) { ctx.fillStyle = `rgba(225,234,232,${0.8 + Math.sin(t) * 0.04})`; ctx.fillRect(0, 0, w, h); }
  ctx.restore();
  ctx.font = "20px system-ui"; ctx.fillStyle = "#9fb8b0"; ctx.fillText(NOTE, 14, h - 14);
  if (bleed > 0.5) { ctx.fillStyle = "#ff6a5e"; ctx.font = "bold 22px system-ui"; ctx.textAlign = "right"; ctx.fillText("시야 불량", w - 14, 30); ctx.textAlign = "left"; }
}

// 수술 부위 그림: 수술포 구멍 사이로 보이는 소독한 피부와 절개선
function fieldTex(kind) {
  const s = 256, cv = document.createElement("canvas"); cv.width = cv.height = s;
  const ctx = cv.getContext("2d");
  const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
  rr(6, 6, s - 12, s - 12, 34); ctx.fillStyle = "#1f6d66"; ctx.fill(); // 구멍 둘레의 접착 테두리
  rr(20, 20, s - 40, s - 40, 26);
  const g = ctx.createRadialGradient(s / 2, s / 2, 20, s / 2, s / 2, s * 0.62);
  g.addColorStop(0, "#d9a074"); g.addColorStop(0.7, "#c98a52"); g.addColorStop(1, "#a9682f");
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  for (let i = 0; i < 14; i += 1) { ctx.strokeStyle = "rgba(150,84,30,.12)"; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(s / 2, s / 2, 20 + i * 9, i, i + 2.4); ctx.stroke(); } // 소독약 붓 자국
  ctx.lineCap = "round";
  if (kind === "open") {
    ctx.fillStyle = "#6e1a1c"; ctx.beginPath(); ctx.ellipse(s / 2, s / 2, 98, 44, 0, 0, 7); ctx.fill();
    const w = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, 78);
    w.addColorStop(0, "#c98478"); w.addColorStop(0.75, "#a85a52"); w.addColorStop(1, "#7a2a28");
    ctx.fillStyle = w; ctx.beginPath(); ctx.ellipse(s / 2, s / 2, 88, 35, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(240,200,170,.5)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(s / 2, s / 2, 100, 46, 0, 0, 7); ctx.stroke();
  } else if (kind === "leg") {
    ctx.strokeStyle = "#6e1a1c"; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(52, s / 2); ctx.lineTo(s - 52, s / 2); ctx.stroke();
    ctx.strokeStyle = "#b86a5e"; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(56, s / 2); ctx.lineTo(s - 56, s / 2); ctx.stroke();
  } else if (kind === "pins") {
    ctx.strokeStyle = "rgba(90,40,90,.55)"; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.moveTo(40, s / 2 + 26); ctx.lineTo(s - 40, s / 2 + 26); ctx.stroke(); // 피부 표시선
  }
  ctx.restore();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/* ---------- 장면 ---------- */

export function createOR(host) {
  const small = Math.min(innerWidth, innerHeight) < 600 || matchMedia("(pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.info.autoReset = false; // 후처리 여러 단계의 그리기 횟수를 한 프레임으로 센다
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  host.appendChild(renderer.domElement);
  textures();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b2422);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 30);
  camera.rotation.order = "YXZ";
  camera.position.copy(EYE);

  // 빛: 주변은 어둡게, 무영등 아래만 밝게
  scene.add(new THREE.HemisphereLight(0xdcecee, 0x56655f, 0.72));
  const spot = new THREE.SpotLight(0xfff6e6, 11, 0, 0.5, 0.75, 2);
  spot.position.set(-0.2, 2.72, -0.5); spot.target.position.set(0.05, 1, -0.72);
  spot.castShadow = true; spot.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); spot.shadow.bias = -0.0004; spot.shadow.normalBias = 0.012; spot.shadow.radius = 5;
  spot.shadow.camera.near = 0.6; spot.shadow.camera.far = 5;
  const spot2 = new THREE.SpotLight(0xf2f6ff, 5, 0, 0.55, 0.8, 2);
  spot2.position.set(0.85, 2.7, -0.7); spot2.target.position.set(0.3, 1, -0.72);
  const fill = new THREE.DirectionalLight(0xdcecff, 0.7); fill.position.set(-2, 3.2, 2.5);
  const back = new THREE.PointLight(0xbfe0e6, 5, 9, 2); back.position.set(0.5, 3.0, -2.6);
  scene.add(spot, spot.target, spot2, spot2.target, fill, back);
  const hemi = scene.children[0], dimmable = []; // 정전 때 어두워질 발광 재질 [재질, 원래 색]
  let power = -1;
  function setPower(p) { // 1: 평소, 0: 수술등과 방 조명이 꺼짐 (모니터 불빛은 남는다)
    if (p === power) return; power = p;
    spot.intensity = 11 * p; spot2.intensity = 5 * p;
    hemi.intensity = 0.1 + 0.62 * p; fill.intensity = 0.06 + 0.64 * p; back.intensity = 0.6 + 4.4 * p; scene.environmentIntensity = 0.12 + 0.38 * p;
    for (const [m, c] of dimmable) m.color.copy(c).multiplyScalar(0.04 + 0.96 * p);
  }
  const dim = (m) => { dimmable.push([m, m.color.clone()]); return m; };
  const panelGlow = dim(glow(0xeaf6ff, 1.5)), ledGlow = dim(glow(0xfff4dc, 3.2));

  /* 방 */
  const RW = 4.6, RD = 3.4, RH = 3.3;
  const T = textures();
  const floorMap = T.floor;
  const floor = mesh(new THREE.PlaneGeometry(RW * 2, RD * 2), new THREE.MeshStandardMaterial({ map: floorMap, color: 0xdde8e4, roughness: 0.3, metalness: 0.0, envMapIntensity: 2.2 })); floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
  const wallMat = (rx) => { const m = T.wall.clone(); m.repeat.set(rx, 2); m.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: m, color: 0xd4e2de, roughness: 0.55, envMapIntensity: 0.8 }); };
  const wall = (w, x, z, ry) => { const m = mesh(new THREE.PlaneGeometry(w, RH), wallMat(Math.round(w / 1.15)), x, RH / 2, z); m.rotation.y = ry; m.castShadow = false; return m; };
  const ceiling = mesh(new THREE.PlaneGeometry(RW * 2, RD * 2), mat(0xc4d0cc, { roughness: 1 }), 0, RH, 0); ceiling.rotation.x = Math.PI / 2; ceiling.castShadow = false;
  scene.add(floor, ceiling, wall(RW * 2, 0, -RD, 0), wall(RD * 2, -RW, 0, Math.PI / 2), wall(RD * 2, RW, 0, -Math.PI / 2), wall(RW * 2, 0, RD, Math.PI));
  const room = new THREE.Group(); scene.add(room);
  // 걸레받이, 벽 보호대
  room.add(rbox(RW * 2, 0.12, 0.03, plastic(0x4f6661, 0.4), 0.01, 0, 0.06, -RD + 0.015), rbox(RW * 2, 0.14, 0.03, metal(0.45), 0.01, 0, 0.98, -RD + 0.015));
  for (const s of [-1, 1]) { const b = rbox(RD * 2, 0.12, 0.03, plastic(0x4f6661, 0.4), 0.01, s * (RW - 0.015), 0.06, 0); b.rotation.y = Math.PI / 2; room.add(b); }
  // 천장 조명판과 환기구
  for (const [x, z] of [[-2.2, -1.6], [2.2, -1.6], [-2.2, 1.4], [2.2, 1.4], [0, -2.7]]) {
    room.add(rbox(1.2, 0.03, 0.6, panelGlow, 0.005, x, RH - 0.012, z), rbox(1.28, 0.02, 0.68, metal(0.5), 0.005, x, RH - 0.004, z));
  }
  for (const x of [-0.9, 0.9]) room.add(rbox(0.6, 0.02, 1.4, mat(0x6f7c79, { roughness: 0.6, metalness: 0.5 }), 0.004, x, RH - 0.008, 0.6));
  // 뒷벽: 가스 콘센트 패널, 판독대, 시계, 물품장
  const panel = group(rbox(0.9, 0.34, 0.04, plastic(0xdfe6e3, 0.4), 0.01, 0, 0, 0));
  [0x2e7d4f, 0xe8e8e2, 0x2f5f9b, 0xd9b23a].forEach((c, i) => { const o = cyl(0.035, 0.03, plastic(c, 0.35), -0.3 + i * 0.2, 0.04, 0.03); o.rotation.x = Math.PI / 2; panel.add(o, rbox(0.1, 0.03, 0.006, plastic(c, 0.5), 0.003, -0.3 + i * 0.2, -0.09, 0.022)); });
  panel.position.set(-2.7, 1.5, -RD + 0.02);
  const viewer = group(rbox(1.0, 0.66, 0.05, plastic(0x2a3235, 0.4), 0.012), rbox(0.92, 0.58, 0.01, glow(0xdfeef2, 0.55), 0.004, 0, 0, 0.026));
  viewer.position.set(2.95, 1.75, -RD + 0.03);
  const clock = wallClock(); clock.position.set(-1.55, 2.62, -RD + 0.03);
  const shelf = group(rbox(1.3, 2.0, 0.42, plastic(0xcfd9d5, 0.4), 0.02, 0, 1.0, 0));
  for (let r = 0; r < 4; r += 1) {
    shelf.add(rbox(1.2, 0.42, 0.02, plastic(0x7f958f, 0.5), 0.01, 0, 0.3 + r * 0.46, 0.2));
    for (let i = 0; i < 5; i += 1) shelf.add(rbox(0.19, 0.12 + ((i + r) % 3) * 0.07, 0.14, plastic([C.blue, C.white, C.drape2, C.yellow, 0xb7c7d6][(i + r * 2) % 5], 0.6), 0.012, -0.44 + i * 0.22, 0.17 + r * 0.46 + ((i + r) % 3) * 0.035, 0.14));
  }
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0xdff2f4, roughness: 0.05, transparent: true, opacity: 0.16, envMapIntensity: 3 });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 1.9), glassM); pane.position.set(0, 1.0, 0.222); shelf.add(pane, rbox(0.02, 1.9, 0.02, metal(0.4), 0.004, 0, 1.0, 0.225));
  shelf.position.set(1.55, 0, -RD + 0.24);
  const door = group(rbox(1.2, 2.2, 0.06, metal(0.5), 0.02, 0, 1.1, 0), rbox(0.36, 0.56, 0.07, mat(0x7fb6c4, { roughness: 0.08, envMapIntensity: 2 }), 0.02, 0.24, 1.55, 0.005), rbox(0.05, 0.5, 0.09, metal(0.3), 0.01, -0.45, 1.1, 0.02), rbox(1.3, 0.3, 0.03, metal(0.6), 0.01, 0, 0.2, 0.03));
  door.position.set(-RW + 0.05, 0, 1.3); door.rotation.y = Math.PI / 2;
  noShadow(panel); noShadow(viewer); noShadow(clock);
  room.add(panel, viewer, clock, shelf, door);
  const esu = esuCart(); esu.position.set(1.5, 0, -2.1); esu.rotation.y = -0.5;
  const suction = suctionStand(); suction.position.set(-0.75, 0, -2.3); suction.rotation.y = 0.5;
  const seat = stool(); seat.position.set(2.7, 0, -2.2);
  const bucket = kickBucket(); bucket.position.set(-0.75, 0, 0.75);
  room.add(esu, suction, seat, bucket);

  // 무영등 두 개
  const lampHead = (x, z, tx, tz) => {
    const shell = mesh(new THREE.SphereGeometry(0.36, 36, 10, 0, Math.PI * 2, 0, Math.PI * 0.32), plastic(0xe4e9e6, 0.32), 0, -0.3, 0);
    const lamp = group(shell, mesh(new THREE.CylinderGeometry(0.325, 0.325, 0.02, 40), plastic(0x2a3235, 0.3), 0, -0.012, 0), cyl(0.022, 0.12, plastic(0xf2f4f0, 0.3), 0, -0.08, 0));
    for (let i = 0; i < 19; i += 1) {
      const ring = i === 0 ? 0 : i < 7 ? 1 : 2, a = (i / (ring === 1 ? 6 : 12)) * Math.PI * 2, r = [0.07, 0.15, 0.26][ring];
      lamp.add(mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.006, 16), ledGlow, ring ? Math.cos(a) * r : 0.07, -0.024, ring ? Math.sin(a) * r : 0));
    }
    noShadow(lamp);
    lamp.position.set(x, 2.62, z); lamp.lookAt(tx, 1, tz); lamp.rotateX(-Math.PI / 2);
    const top = V(x, 2.72, z), elbow = V(x * 0.4 + 0.1, 3.02, z - 0.25);
    room.add(lamp, noShadow(rod(0.022, top, elbow, plastic(0xe4e9e6, 0.35))), noShadow(rod(0.03, elbow, V(0.2, RH, -1.0), plastic(0xe4e9e6, 0.35))), noShadow(ball(0.045, plastic(0xe4e9e6, 0.35), elbow.x, elbow.y, elbow.z)));
  };
  lampHead(-0.25, -0.5, 0.05, -0.72); lampHead(0.9, -0.75, 0.3, -0.72);

  /* 수술대와 환자. rig는 수술에 따라 좌우로 옮긴다 (수술 부위가 정면에 오게) */
  const rig = new THREE.Group(); rig.position.set(0.03, 0, TABLE_Z); scene.add(rig);
  const headEnd = new THREE.Group(); scene.add(headEnd); // 마취 쪽 사람과 장비. rig와 함께 옮긴다
  rig.add(
    rbox(2.3, 0.07, 0.62, plastic(0x23292c, 0.6), 0.03, 0.13, 0.95, 0), rbox(2.2, 0.05, 0.56, metal(0.4), 0.02, 0.13, 0.89, 0),
    rbox(0.26, 0.74, 0.3, plastic(0xcfd6d2, 0.4), 0.04, 0.05, 0.5, 0), rbox(1.0, 0.1, 0.56, plastic(0x3a4548, 0.45), 0.04, 0.05, 0.07, 0),
    rbox(0.5, 0.025, 0.12, metal(0.4), 0.01, -0.5, 0.9, 0.34), rbox(0.5, 0.025, 0.12, metal(0.4), 0.01, -0.5, 0.9, -0.34),
  );
  // 가림막(마취 쪽)과 그 너머의 환자 머리
  rig.add(rod(0.01, V(-0.62, 0.9, -0.44), V(-0.62, 1.55, -0.44), metal()), rod(0.01, V(-0.62, 0.9, 0.44), V(-0.62, 1.55, 0.44), metal()), rod(0.01, V(-0.62, 1.55, -0.44), V(-0.62, 1.55, 0.44), metal()));
  const drapeMat = cloth(C.drape, 3, "drape"); drapeMat.side = THREE.DoubleSide;
  const screenMat = drapeMat.clone(); screenMat.color.set(C.drape2);
  const screenCloth = mesh(new THREE.PlaneGeometry(0.92, 0.62, 12, 6), screenMat, -0.62, 1.25, 0); screenCloth.rotation.y = Math.PI / 2;
  { const p = screenCloth.geometry.attributes.position; for (let i = 0; i < p.count; i += 1) p.setZ(i, Math.sin(p.getX(i) * 14) * 0.012 * (0.4 - p.getY(i))); screenCloth.geometry.computeVertexNormals(); }
  const pHead = group(ball(0.1, mat(0xd8a98a, { roughness: 0.6 }), -0.86, 1.1, 0), rbox(0.34, 0.07, 0.4, cloth(0xdfe7ea, 2), 0.03, -0.88, 1.0, 0));
  const pCap = mesh(new THREE.SphereGeometry(0.106, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), cloth(0x7fb4d6, 2), -0.875, 1.105, 0); pCap.rotation.z = Math.PI / 2 - 0.3;
  pHead.add(pCap, tube([V(-0.84, 1.19, 0), V(-0.9, 1.3, 0.03), V(-1.05, 1.28, 0.12), V(-1.3, 1.1, 0.2)], 0.011, plastic(0xbfd6de, 0.5), 20), rbox(0.05, 0.02, 0.07, plastic(0xf3f4f0, 0.5), 0.006, -0.845, 1.185, 0));
  rig.add(screenCloth, pHead);

  // 환자 몸: 타원체 여러 개의 높이를 부드럽게 합쳐 수술포가 그 위에 얹히게 한다
  const bodyState = { swell: 0, brk: 0 };
  const parts = () => {
    const s = bodyState.swell, b = bodyState.brk;
    return [ // cx, cz, rx, rz, 높이
      [-0.4, 0, 0.3, 0.2, 0.225], [0.05, 0, 0.3, 0.185 + s * 0.03, 0.19 + s * 0.085], [0.36, 0, 0.2, 0.19, 0.175],
      [-0.2, 0.25, 0.42, 0.055, 0.09], [-0.2, -0.25, 0.42, 0.055, 0.09],
      [0.56, 0.1, 0.24, 0.085, 0.155], [0.56, -0.1, 0.24, 0.085, 0.155], [0.78, 0.1, 0.1, 0.068, 0.115], [0.78, -0.1, 0.1, 0.068, 0.115],
      [0.9, 0.1, 0.13, 0.06, 0.1], [1.04 - b * 0.01, 0.1 + b * 0.055, 0.12, 0.058, 0.098 - b * 0.012], [0.965, 0.115 + b * 0.02, 0.035, 0.04, b * 0.125], // 어긋난 정강이와 튀어나온 자리
      [0.97, -0.1, 0.22, 0.06, 0.1], [1.2 - b * 0.01, 0.1 + b * 0.095, 0.09, 0.06, 0.125], [1.2, -0.1, 0.09, 0.06, 0.125],
    ];
  };
  let partList = parts();
  function heightAt(x, z) {
    let sum = 0;
    for (const [cx, cz, rx, rz, ry] of partList) {
      const dx = (x - cx) / (rx * 1.12), dz = (z - cz) / (rz * 1.22);
      const d = 1 - dx * dx - dz * dz;
      if (d > 0) { const h = ry * d ** 0.62; sum += h ** 5; }
    }
    return TOP + 0.012 + sum ** 0.2 + smooth(-0.48, -0.62, x) * 0.07 * (1 - (z / 0.5) ** 2) + 0.004 * Math.sin(x * 23 + z * 9) * Math.sin(z * 17 - x * 5);
  }
  const NX = 140, NS = 60, X0 = -0.62, X1 = 1.34, HALF = 0.36, REACH = 0.94;
  const drapeGeo = new THREE.PlaneGeometry(1, 1, NX, NS);
  const drape = mesh(drapeGeo, drapeMat); rig.add(drape);
  { const uv = drapeGeo.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 1.0, uv.getY(i) * 1.0); }
  function layDrape() {
    const p = drapeGeo.attributes.position;
    let i = 0;
    for (let j = 0; j <= NS; j += 1) {
      const s = -REACH + (j / NS) * REACH * 2, side = Math.sign(s), d = Math.abs(s) - HALF;
      for (let k = 0; k <= NX; k += 1, i += 1) {
        const x = X0 + (k / NX) * (X1 - X0);
        if (d <= 0) { p.setXYZ(i, x, heightAt(x, s), s); continue; }
        const edge = heightAt(x, side * HALF);
        const fold = (Math.sin(x * 21 + side * 2) * 0.022 + Math.sin(x * 47 + side) * 0.008) * Math.min(1, d * 5);
        p.setXYZ(i, x, TOP + (edge - TOP) * Math.max(0, 1 - d * 5) - d * 0.96 + 0.012, side * (HALF + 0.045 * (1 - Math.exp(-d * 9)) + fold));
      }
    }
    p.needsUpdate = true; drapeGeo.computeVertexNormals();
  }
  // 수술포 굴곡을 따라 얹히는 얇은 조각 (피부 구멍, 얼룩)
  const patches = [], patchMeshes = [];
  function patch(cx, cz, rx, rz, material, lift = 0.004) {
    const n = 18, geo = new THREE.PlaneGeometry(1, 1, n, n);
    const m = new THREE.Mesh(geo, material); m.receiveShadow = true; patchMeshes.push(m);
    const g = group(m); g.position.set(cx, 0, cz);
    const lay = () => {
      const p = geo.attributes.position; let i = 0;
      g.position.y = heightAt(cx, cz);
      for (let j = 0; j <= n; j += 1) for (let k = 0; k <= n; k += 1, i += 1) {
        const x = (k / n * 2 - 1) * rx, z = (j / n * 2 - 1) * rz;
        p.setXYZ(i, x, heightAt(cx + x, clamp(cz + z, -HALF, HALF)) - g.position.y + lift, z);
      }
      p.needsUpdate = true; geo.computeVertexNormals();
    };
    patches.push(lay);
    return g;
  }
  const skinM = (kind) => new THREE.MeshStandardMaterial({ map: fieldTex(kind), roughness: 0.5, alphaTest: 0.5, side: THREE.DoubleSide });
  const AB = [0.05, 0], LEG = [0.95, 0.1];

  // 수술 부위
  const F = {};
  F.lap = patch(...AB, 0.2, 0.17, skinM("lap"));
  for (const [x, z, tx, tz] of [[-0.02, 0.085, 0, 0.04], [0.11, -0.05, 0.04, -0.03], [-0.12, -0.05, -0.04, -0.03], [0.13, 0.07, 0.04, 0.02]]) {
    const a = V(x, 0.0, z), b = V(x + tx, 0.11, z + tz), mid = a.clone().lerp(b, 0.62);
    F.lap.add(rod(0.0085, a, mid, plastic(0xe9eef0, 0.3)), rod(0.017, mid, b, plastic(0x3f79ad, 0.35)), rod(0.02, b.clone().lerp(mid, 0.25), b, plastic(0xdfe6ea, 0.3)));
  }
  F.lap.add(rod(0.0042, V(0.11, 0.02, -0.05), V(0.25, 0.36, -0.17), metal()), rod(0.0042, V(-0.12, 0.02, -0.05), V(-0.25, 0.34, -0.17), metal()));
  F.lap.add(rod(0.008, V(-0.02, 0.02, 0.085), V(-0.03, 0.3, 0.2), metal(0.3)), rbox(0.05, 0.09, 0.05, plastic(0x2a3235, 0.4), 0.012, -0.032, 0.34, 0.215), tube([V(-0.032, 0.38, 0.23), V(-0.1, 0.4, 0.36), V(-0.3, 0.1, 0.4), V(-0.5, 0.0, 0.36)], 0.006, plastic(0x2a3235, 0.5), 24));
  F.open = patch(...AB, 0.21, 0.17, skinM("open"));
  const bal = balfour(0.2, 0.082); bal.position.y = 0.012; F.open.add(bal);
  const tucked = lapSponge(true); tucked.scale.set(0.5, 2, 0.4); tucked.position.set(-0.1, 0.012, 0.03); tucked.rotation.y = 0.4; F.open.add(tucked);
  F.fx = patch(...LEG, 0.17, 0.085, skinM("leg"));
  F.fx.add(rbox(0.16, 0.004, 0.014, metal(0.25), 0.002, 0, 0.012, 0.0));
  for (let i = 0; i < 6; i += 1) F.fx.add(cyl(0.0046, 0.005, mat(0x59646a, { metalness: 1, roughness: 0.3 }), -0.066 + i * 0.0265, 0.015, 0.0));
  for (const s of [-1, 1]) { const r = retractor(0.11); r.position.set(s * 0.045, 0.03, s * 0.05); r.rotation.set(s * 0.9, s > 0 ? 1.57 : -1.57, 0); F.fx.add(r); }
  F.skinAb = patch(...AB, 0.2, 0.17, skinM("intact")); F.skinLeg = patch(...LEG, 0.17, 0.085, skinM("intact")); // 절개하기 전 피부
  F.exfix = patch(...LEG, 0.2, 0.085, skinM("pins"));
  const fixator = exFix(0.32); fixator.position.set(0, 0.03, 0.005); F.exfix.add(fixator);
  // 벌어진 배 안에 고이는 누런 액체, 다리 상처에 차오르는 피
  const poolMat = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.08, transparent: true, opacity: 0, clearcoat: 1, depthWrite: false });
  const bowelPool = mesh(new THREE.CircleGeometry(1, 28), poolMat(0xc9b62e), 0, 0.026, 0); bowelPool.rotation.x = -Math.PI / 2; bowelPool.scale.set(0.07, 0.027, 1); bowelPool.castShadow = false; F.open.add(bowelPool);
  const legPool = mesh(new THREE.CircleGeometry(1, 28), poolMat(0x8f1418), 0, 0.02, 0); legPool.rotation.x = -Math.PI / 2; legPool.castShadow = false; F.fx.add(legPool);
  const pressGauze = gauze(true, 0.11); pressGauze.position.set(0, 0.03, 0); pressGauze.visible = false; F.fx.add(pressGauze);
  // 봉합 중: 바늘집게, 굽은 바늘, 실
  const sewKit = group(needleHolder(0.2), needle(1.6), tube([V(0.11, 0, 0), V(0.14, 0.05, 0.03), V(0.08, 0.13, 0.06), V(0.16, 0.2, 0.02)], 0.0016, plastic(0x3b2a86, 0.5), 24));
  sewKit.children[0].position.set(-0.02, 0.05, 0.02); sewKit.children[0].rotation.set(0, 0.3, 0.5); sewKit.children[1].position.set(0.085, 0.012, 0);
  sewKit.visible = false; rig.add(sewKit);
  for (const f of Object.values(F)) { f.visible = false; rig.add(f); f.traverse((m) => { if (m.isMesh) m.castShadow = true; }); }
  // 다리 수술포에 번지는 피: 수술포 정점 색으로 젖은 얼룩을 만든다 (겹친 면이 없어 깨지지 않는다)
  const dcol = new THREE.BufferAttribute(new Float32Array((NX + 1) * (NS + 1) * 3).fill(1), 3);
  drapeGeo.setAttribute("color", dcol); drapeMat.vertexColors = true;
  let stainNow = -1;
  function paintStain(k) {
    if (Math.abs(k - stainNow) < 0.004) return;
    stainNow = k;
    let i = 0;
    for (let j = 0; j <= NS; j += 1) {
      const s = -REACH + (j / NS) * REACH * 2;
      for (let q = 0; q <= NX; q += 1, i += 1) {
        const x = X0 + (q / NX) * (X1 - X0);
        const wob = 1 + 0.22 * Math.sin(x * 31 + s * 17) + 0.14 * Math.sin(x * 67 - s * 41);
        const d = Math.hypot((x - 0.97) / 0.17, (s - 0.19) / (s > 0.19 ? 0.4 : 0.15)) * wob; // 옆으로 흘러내린다
        const a = k <= 0 ? 0 : smooth(k * 1.05, k * 0.55, d) * Math.min(1, k * 2.5);
        dcol.setXYZ(i, 1 + a * 3.6, 1 - a * 0.95, 1 - a * 0.93);
      }
    }
    dcol.needsUpdate = true;
  }
  const relay = () => { partList = parts(); layDrape(); patches.forEach((f) => f()); };
  relay();

  /* 사람들 */
  const surgeon = person({ glasses: true, lamp: true, seedN: 1 }); surgeon.position.set(-0.02, 0, -1.36); scene.add(surgeon);
  const assistant = person({ cap: 0x4a6fa0, glasses: true, skin: 0xc99473, seedN: 2 }); assistant.position.set(0.66, 0, -1.34); assistant.rotation.y = -0.35; scene.add(assistant);
  const circulator = person({ gown: C.gown2, cap: 0x9b5d86, sterile: false, seedN: 3 }); circulator.position.set(2.05, 0, -1.0); circulator.rotation.y = -1.15; scene.add(circulator);
  const anesth = person({ gown: 0x55708f, cap: 0x54648c, sterile: false, skin: 0xe0b394, seedN: 4 }); anesth.position.set(-1.5, 0, -1.2); anesth.rotation.y = 0.9; headEnd.add(anesth);
  const helper = person({ gown: 0x7f8b96, cap: 0x8a94a0, sterile: false, seedN: 5 }); helper.position.set(-2.15, 0, 0.0); helper.rotation.y = 1.2; scene.add(helper);
  const relief = person({ cap: 0xb58a3c, seedN: 6 }); relief.position.set(1.6, 0, 0.05); relief.rotation.y = -1.45; scene.add(relief);
  // 추가 수술팀 (평소에는 방 밖)
  const lead = person({ gown: 0x4a7396, cap: 0x2d4f7c, glasses: true, seedN: 7 }); scene.add(lead);
  const aide = person({ gown: 0x4a7396, cap: 0x6a7fa8, skin: 0xcf9c7c, seedN: 8 }); scene.add(aide);
  surgeon.userData.head.rotation.x = 0.5; assistant.userData.head.rotation.x = 0.5; anesth.userData.head.rotation.x = 0.15;
  const REST_L = V(-0.25, 1.23, 0.42), REST_R = V(0.32, 1.23, 0.42);
  /* 손이 수술포, 기구대, 몸통, 다른 손을 뚫지 않게 목표 위치를 밀어낸다 */
  const crew = { 집도의: surgeon, 보조의: assistant, 순회: circulator, 마취과: anesth, 이송: helper, 교대: relief, 추가집도의: lead, 추가보조: aide };
  for (const who of Object.values(crew)) for (const a of who.userData.arms) { a.who = who; a.pts = [V(0, -9, 0), V(0, -9, 0), V(0, -9, 0)]; a.fore = [V(0, -9, 0), V(0, -9, 0)]; }
  const allArms = () => Object.values(crew).filter((w) => w.visible).flatMap((w) => w.userData.arms);
  const TORSO = [0.2, 0.15], _v = V(0, 0, 0), HAND_AT = [-0.01, 0.05, 0.11], HAND_GAP = 0.1;
  let built = false; // 기구대까지 다 만든 뒤부터 기구대 높이를 본다
  // 그 자리에 놓인 면의 높이 (수술포, 기구대, 두 번째 기구대). 아무것도 없으면 -1
  function surfaceY(wx, wz) {
    let y = -1;
    rig.worldToLocal(_v.set(wx, 0, wz));
    if (_v.x > X0 && _v.x < X1 && Math.abs(_v.z) < HALF + 0.05) y = heightAt(_v.x, clamp(_v.z, -HALF, HALF));
    if (!built) return y;
    mayo.worldToLocal(_v.set(wx, mayo.position.y, wz));
    if (Math.abs(_v.x) < 0.41 && Math.abs(_v.z) < 0.29) y = Math.max(y, mayo.position.y + trayY(_v.x, _v.z));
    if (table2.visible) { table2.worldToLocal(_v.set(wx, 0, wz)); if (Math.abs(_v.x) < 0.5 && Math.abs(_v.z) < 0.3) y = Math.max(y, 1.0); }
    return y;
  }
  // 기구대 위 물건의 높이 (기구대 기준): 덮개 위 도구, 노란 트레이, 거즈 더미
  const trayY = (x, z) => (Math.hypot(x - stack[0].position.x, z - stack[0].position.z) < 0.075 ? 0.08 : 0.035);
  let frameNo = 0;
  function place(arm, p, palmDown) {
    const who = arm.who, side = arm.side;
    (arm.want ??= V(0, 0, 0)).copy(p); arm.palmDown = palmDown; arm.placedAt = frameNo;
    who.updateWorldMatrix(true, false);
    const w = who.localToWorld(p.clone());
    for (const q of Object.values(crew)) { // 몸통 밖으로
      if (!q.visible) continue;
      const l = q.worldToLocal(_v.copy(w));
      if (l.y < 0.3 || l.y > 1.5) continue;
      const pad = q === who ? 0.07 : 0.15, r = Math.hypot(l.x / (TORSO[0] + pad), l.z / (TORSO[1] + pad));
      if (r >= 1) continue;
      if (q === who) l.z = (TORSO[1] + 0.08) * Math.sqrt(Math.max(0.05, 1 - (l.x / (TORSO[0] + 0.07)) ** 2)); // 자기 몸은 앞으로
      else { const k = 1.02 / Math.max(r, 0.2); l.x *= k; l.z *= k; }
      w.copy(q.localToWorld(l.clone()));
    }
    const clear = palmDown ? 0.048 : 0.03, mine = arm.pts, local = V(0, 0, 0), push = V(0, 0, 0);
    arm.raise = 0;
    // 실제 손 자세로 놓아 보고, 손목에서 손끝까지 구 세 개가 면과 다른 손에 닿으면 밀어내고 다시 놓는다
    for (let turn = 0; turn < 8; turn += 1) {
      arm.set(who.worldToLocal(local.copy(w)));
      if (arm.roll != null) arm.hand.rotation.z = arm.roll; else if (palmDown) arm.hand.rotation.z = Math.PI;
      arm.hand.updateWorldMatrix(false, false);
      HAND_AT.forEach((s, i) => arm.hand.localToWorld(mine[i].set(side * 0.016, 0, s))); // 엄지 쪽으로 조금 치우친 손 가운데
      who.localToWorld(arm.fore[0].copy(arm.mid)); who.localToWorld(arm.fore[1].copy(arm.mid).lerp(arm.to, 0.6)); // 팔꿈치와 아래팔 가운데
      let lift = 0; push.set(0, 0, 0);
      for (const s of [-0.07, -0.01, 0.05, 0.11, 0.15]) for (const x of [-0.04 + side * 0.016, side * 0.016, 0.04 + side * 0.03]) { // 손 너비까지 본다
        const m = arm.hand.localToWorld(_v.set(x, 0, s)), my = m.y, y = surfaceY(m.x, m.z);
        if (y > 0 && my < y + clear && my > y - 0.3) lift = Math.max(lift, y + clear - my);
      }
      for (const o of allArms()) {
        if (o === arm) continue;
        for (const a of mine) for (const b of o.pts) {
          const gap = _v.copy(a).sub(b); 
          const dist = gap.length();
          if (dist >= HAND_GAP) continue;
          gap.setY(0);
          if (gap.lengthSq() < 1e-6) gap.set(side, 0, 0.3);
          push.addScaledVector(gap.normalize(), HAND_GAP - dist);
        }
      }
      let up = 0; // 아래팔 가운데가 면보다 낮으면 팔꿈치를 든다
      for (const t of [0.35, 0.7]) {
        const f = who.localToWorld(_v.copy(arm.mid).lerp(arm.to, t)), fy = f.y, y = surfaceY(f.x, f.z);
        if (y > 0 && fy < y + 0.052 && fy > y - 0.3) up = Math.max(up, (y + 0.052 - fy) / (1 - t));
      }
      if (up > 0.001 && arm.raise < 0.3) arm.raise += up;
      else up = 0;
      if (lift < 0.0005 && push.lengthSq() < 1e-7 && !up) break;
      for (const o of allArms()) { // 아래팔이 다른 사람의 팔과 엇갈리지 않게
        if (o.who === who) continue;
        for (const b of [...o.fore, o.pts[0]]) {
          const gap = _v.copy(arm.fore[1]).sub(b), dist = gap.length();
          if (dist >= 0.1) continue;
          gap.setY(0);
          if (gap.lengthSq() < 1e-6) gap.set(side, 0, 0.3);
          push.addScaledVector(gap.normalize(), (0.1 - dist) * 1.4);
        }
      }
      if (push.length() > 0.06) push.setLength(0.06);
      if (turn >= 3 && push.lengthSq() > 1e-7) lift += 0.03; // 옆으로 못 빠지면 위로 포갠다
      w.y += lift; w.add(push);
    }
  }
  // 이번 프레임에 따로 움직이지 않은 손도 주변이 바뀌었을 수 있으니 원래 자리 기준으로 다시 놓는다
  const stand = [surgeon, assistant, circulator].map((p) => [p, p.position.x]);
  function settle() {
    const arms = allArms();
    for (const a of arms) if (a.want && a.placedAt !== frameNo) place(a, _w.copy(a.want), a.palmDown);
    for (const a of arms) if (a.want) place(a, _w.copy(a.want), a.palmDown); // 한 번 더 돌려 서로 맞춘다
    // 팔꿈치가 다른 사람의 팔꿈치나 몸통에 닿으면 몸 쪽으로 붙인다
    for (const a of arms) {
      if (a.tight >= 1) continue;
      const e = a.who.localToWorld(_w.copy(a.mid)); let near = false;
      const f = a.who.localToWorld(_f.copy(a.mid).lerp(a.to, 0.5));
      for (const o of arms) {
        if (o.who === a.who) continue;
        const oe = o.who.localToWorld(_v.copy(o.mid));
        if (e.distanceTo(oe) < 0.16 || f.distanceTo(oe) < 0.12) near = true;
        const of = o.who.localToWorld(_v.copy(o.mid).lerp(o.to, 0.5));
        if (f.distanceTo(of) < 0.11 || e.distanceTo(of) < 0.12) near = true;
      }
      for (const q of Object.values(crew)) if (q.visible && q !== a.who) { const l = q.worldToLocal(_v.copy(e)); if (Math.hypot(l.x / (TORSO[0] + 0.09), l.z / (TORSO[1] + 0.09)) < 1) near = true; }
      if (near) a.tight = Math.min(1, a.tight + 0.34);
    }
  }
  const _w = V(0, 0, 0), _f = V(0, 0, 0);
  const down = (arm, p) => place(arm, p, true);
  // 지금 프레임에서 손 정점이 수술포, 기구대, 몸통, 다른 손 안으로 3mm 넘게 들어간 곳을 센다 (일부러 쥔 물건은 대상이 아니다)
  function penetration(limit = 0.003) {
    scene.updateMatrixWorld(true);
    const pairs = {}; let count = 0, worst = 0, total = 0;
    const hit = (pair, depth) => { if (depth <= limit) return; count += 1; worst = Math.max(worst, depth); const e = (pairs[pair] ??= { count: 0, mm: 0 }); e.count += 1; e.mm = Math.max(e.mm, +(depth * 1000).toFixed(1)); };
    const names = Object.entries(crew).filter(([, w]) => w.visible);
    const hands = names.flatMap(([name, w]) => w.userData.arms.map((a) => ({ name: `${name} ${a.side < 0 ? "오른손" : "왼손"}`, who: w, a, m: a.hand.children.find((c) => c.isMesh && c.geometry.attributes.position.count > 100) })));
    const p = V(0, 0, 0), l = V(0, 0, 0);
    for (const h of hands) {
      const skin = actors.find((x) => x.g === h.who)?.meshes.hand, m = skin ?? h.m; // 뼈대가 있으면 실제로 보이는 손으로 잰다
      if (!m) continue;
      const pos = m.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 1) {
        if (skin) { if (pos.getX(i) * h.a.side < 0) continue; skin.getVertexPosition(i, p).applyMatrix4(skin.matrixWorld); }
        else p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
        total += 1;
        rig.worldToLocal(l.copy(p));
        if (l.x > X0 && l.x < X1 && Math.abs(l.z) < HALF && l.y > TOP - 0.05) hit(`${h.name} / 수술포`, heightAt(l.x, l.z) - l.y);
        mayo.worldToLocal(l.copy(p));
        if (Math.abs(l.x) < 0.39 && Math.abs(l.z) < 0.27 && l.y > -0.04) hit(`${h.name} / 기구대`, (Math.hypot(l.x - stack[0].position.x, l.z - stack[0].position.z) < 0.05 && stack[0].visible ? 0.07 : 0.022) - l.y);
        if (table2.visible) { table2.worldToLocal(l.copy(p)); if (Math.abs(l.x) < 0.47 && Math.abs(l.z) < 0.28 && l.y > 0.85) hit(`${h.name} / 두 번째 기구대`, 0.96 - l.y); }
        for (const [name, q] of names) {
          q.worldToLocal(l.copy(p));
          if (l.y < 0.35 || l.y > 1.4) continue;
          const r = Math.hypot(l.x / TORSO[0], l.z / TORSO[1]);
          if (r < 1) hit(`${h.name} / ${name} 몸통`, (1 - r) * TORSO[1]);
        }
        for (const o of hands) if (o.a !== h.a) hit(`${h.name} / ${o.name}`, 0.03 - Math.min(...o.a.pts.map((c) => p.distanceTo(c))));
      }
    }
    // 팔: 위팔과 아래팔을 캡슐(반지름 5cm, 손목 쪽 4cm)로 보고 다른 사람의 팔·몸통, 수술포와 견준다
    const caps = names.flatMap(([name, w]) => w.userData.arms.flatMap((a) => {
      const S = w.localToWorld(a.shoulder.clone()), M = w.localToWorld(a.mid.clone()), H = w.localToWorld(a.to.clone());
      const tag = `${name} ${a.side < 0 ? "오른팔" : "왼팔"}`;
      return [{ tag, w, pts: [0.35, 0.65, 1].map((t) => S.clone().lerp(M, t)), r: 0.05 }, { tag, w, pts: [0.25, 0.5, 0.75].map((t) => M.clone().lerp(H, t)), r: 0.042 }];
    }));
    for (const c of caps) for (const q of c.pts) {
      total += 1;
      rig.worldToLocal(l.copy(q));
      if (l.x > X0 && l.x < X1 && Math.abs(l.z) < HALF && l.y > TOP - 0.05) hit(`${c.tag} / 수술포`, heightAt(l.x, l.z) - (l.y - c.r));
      for (const [name, w] of names) {
        if (w === c.w) continue;
        w.worldToLocal(l.copy(q));
        if (l.y > 0.35 && l.y < 1.4) { const r = Math.hypot(l.x / (TORSO[0] + c.r), l.z / (TORSO[1] + c.r)); if (r < 1) hit(`${c.tag} / ${name} 몸통`, (1 - r) * (TORSO[1] + c.r)); }
      }
      for (const o of caps) if (o.w !== c.w) for (const b of o.pts) hit(`${c.tag} / ${o.tag}`, c.r + o.r - q.distanceTo(b));
    }
    return { count, maxMm: +(worst * 1000).toFixed(1), pairs, checked: total };
  }
  down(surgeon.userData.arms[0], REST_L); down(surgeon.userData.arms[1], REST_R);
  const A_L = V(-0.2, 1.2, 0.4), A_R = V(0.12, 1.2, 0.42);
  down(assistant.userData.arms[0], A_L); down(assistant.userData.arms[1], A_R);
  // 순회는 차트 양옆 아래를 쥔다 (손바닥이 차트 옆면을 향한다)
  circulator.userData.arms[0].roll = -1.25; circulator.userData.arms[1].roll = 1.25;
  place(circulator.userData.arms[0], V(-0.148, 1.035, 0.27), false); place(circulator.userData.arms[1], V(0.148, 1.035, 0.27), false);
  assistant.rotation.z = -0.035; circulator.rotation.z = 0.03; circulator.userData.head.rotation.z = -0.07; // 조수는 조금 기울고 순회는 한쪽 다리에 무게
  const chart = rbox(0.24, 0.012, 0.32, plastic(0x2f3a3d, 0.5), 0.006, 0, 1.1, 0.36); chart.add(rbox(0.21, 0.004, 0.28, plastic(0xf4f6f2, 0.7), 0.002, 0, 0.008, 0)); chart.rotation.x = 0.5; circulator.add(chart);
  down(anesth.userData.arms[0], V(-0.2, 1.02, 0.24)); down(anesth.userData.arms[1], V(0.2, 1.04, 0.3));
  // 사람의 두 손을 방 안의 한 점으로 가져간다
  const handsTo = (who, world, spread = 0.11, wob = 0, reach = 1) => {
    const p = who.worldToLocal(world.clone());
    if (reach < 1) p.lerp(_w.set(0, 1.0, 0.32), 1 - reach);
    who.userData.arms.forEach((a, i) => down(a, p.clone().add(V((i ? 1 : -1) * spread + Math.sin(time * 1.9 + i * 2) * wob, 0.05 + Math.cos(time * 2.3 + i) * wob * 0.5, -0.04))));
  };
  /* 뼈대가 있는 사람 (Microsoft Rocketbox, MIT. tools/blender/make_rocketbox.py). 손 위치와 충돌 계산은 위의 것을 그대로 쓰고, 보이는 몸만 뼈대로 따라 움직인다 */
  const LOOKS = { // [얼굴, 키 배율, 가운 또는 수술복 색, 모자 색, 피부 색조, 앞으로 숙임]
    집도의: ["a", 0.975, C.gown, C.cap, 0xffffff, 0.1], 보조의: ["b", 0.965, C.gown, 0x4a6fa0, 0xf6e4d6, 0.1], 교대: ["c", 0.925, C.gown, 0xb58a3c, 0xffffff, 0.02],
    순회: ["c", 0.92, 0x7db0e6, 0x9b5d86, 0xfff6ee, 0.03], 마취과: ["c", 0.935, 0x6a9ad6, 0x54648c, 0xf0dccb, 0.06], 이송: ["a", 0.97, 0x93a9c4, 0x8a94a0, 0xf0d8c6, 0.02],
    추가집도의: ["c", 0.94, 0x3f8f95, 0x2d4f7c, 0xf8e8dc, 0.1], 추가보조: ["b", 0.955, 0x3f8f95, 0x6a7fa8, 0xeed2bb, 0.1],
  };
  const STERILE = new Set(["집도의", "보조의", "교대", "추가집도의", "추가보조"]), actors = [];
  const Q = () => new THREE.Quaternion(), qa = Q(), qb = Q(), qc = Q(), qp = Q(), qg = Q(), m4 = new THREE.Matrix4(), eul = new THREE.Euler();
  const [p1, p2, p3, p4, p5, p6] = Array.from({ length: 6 }, () => V(0, 0, 0));
  // 위팔과 아래팔 길이를 지키는 팔꿈치 자리. 모자라면 팔을 조금 늘인다 (늘인 비율을 돌려준다)
  function elbowAt(S, T, pole, a, b, out) {
    const d = Math.max(0.05, S.distanceTo(T)), k = Math.max(1, (d * 1.004) / (a + b)), A = a * k, B = b * k;
    p5.copy(T).sub(S).divideScalar(d); p6.copy(pole).sub(S); p6.addScaledVector(p5, -p6.dot(p5));
    if (p6.lengthSq() < 1e-6) p6.set(0, -1, 0); p6.normalize();
    const c = clamp((A * A + d * d - B * B) / (2 * A * d), -1, 1);
    out.copy(S).addScaledVector(p5, A * c).addScaledVector(p6, A * Math.sqrt(1 - c * c));
    return k;
  }
  function usePeopleRig(rigs, clone) {
    const matOf = (src, color, over = {}) => { const m = src.clone(); m.color.set(color); m.roughness = 0.85; m.metalness = 0; return Object.assign(m, over); };
    for (const [name, g] of Object.entries(crew)) {
      const [face, size, color, cap, tone, lean] = LOOKS[name], sterile = STERILE.has(name);
      const root = clone(rigs.a.scene), B = {}, rest = new Map(), meshes = {};
      root.traverse((o) => { if (o.isBone) { B[o.name.replace("Bip01_", "")] = o; rest.set(o, { q: o.quaternion.clone(), p: o.position.clone() }); } if (o.isSkinnedMesh) meshes[o.name] = o; });
      if (face !== "a") rigs[face].scene.traverse((o) => { // 다른 얼굴: 같은 뼈대에 머리와 모자만 바꿔 단다
        if (!o.isSkinnedMesh) return;
        const m = meshes[o.name], bones = o.skeleton.bones.map((x) => B[x.name.replace("Bip01_", "")]);
        m.geometry = o.geometry; m.material = o.material; m.bind(new THREE.Skeleton(bones, o.skeleton.boneInverses), o.bindMatrix); m.updateMorphTargets();
      });
      const drop = sterile ? ["shirt", "arm"] : ["gown", "cuff"];
      for (const n of drop) meshes[n]?.removeFromParent();
      const use = { gown: cloth(color, 5), cuff: latex(), shirt: matOf(meshes.shirt.material, color, { side: THREE.DoubleSide }), pants: matOf(meshes.pants.material, sterile ? 0x2f6f83 : color), cap: matOf(meshes.cap.material, cap), mask: matOf(meshes.mask.material, face === "b" ? 0xc9e6f2 : 0xf2f6f7),
        head: matOf(meshes.head.material, tone, { roughness: 0.6 }), arm: matOf(meshes.arm.material, tone, { roughness: 0.6 }), hand: sterile ? latex() : matOf(meshes.hand.material, tone, { roughness: 0.6 }), shoes: matOf(meshes.shoes.material, 0xdfe8ec) };
      for (const [n, m] of Object.entries(meshes)) { m.material = use[n] ?? m.material; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; }
      root.scale.setScalar(size);
      for (const c of g.children) if (c !== chart && c !== held) c.traverse((o) => { if (o.isMesh) o.visible = false; });
      g.add(root); g.updateMatrixWorld(true); root.updateMatrixWorld(true);
      // 보안경과 헤드램프는 머리뼈에 붙인다
      const extras = g.userData.head.children.find((c) => !c.isMesh && c.children.length);
      if (extras) {
        extras.traverse((o) => { o.visible = true; if (o.material?.transparent) { o.material.opacity = 0.07; o.castShadow = false; } });
        g.worldToLocal(B.LEye.getWorldPosition(p1)); g.add(extras); extras.position.set(0, p1.y - 0.032, p1.z - 0.062); extras.scale.set(0.92, 1, 1.04); extras.updateMatrixWorld(true); B.Head.attach(extras);
      }
      const actor = { g, B, rest, meshes, root, lean, seed: actors.length * 1.37, arms: [] };
      g.worldToLocal(B.L_UpperArm.getWorldPosition(p1));
      for (const arm of g.userData.arms) {
        const S = arm.side > 0 ? "L_" : "R_", up = B[`${S}UpperArm`], fore = B[`${S}Forearm`], hand = B[`${S}Hand`];
        const a = fore.position.length() * size, b = hand.position.length() * size;
        // 손가락을 손바닥 쪽으로 자연스럽게 굽힌다
        const f = hand.worldToLocal(B[`${S}Finger2`].getWorldPosition(V(0, 0, 0))).normalize();
        const x = hand.worldToLocal(B[`${S}Finger1`].getWorldPosition(V(0, 0, 0))).sub(hand.worldToLocal(B[`${S}Finger4`].getWorldPosition(V(0, 0, 0)))).multiplyScalar(arm.side);
        x.addScaledVector(f, -x.dot(f)).normalize();
        const basis = new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(x, V(0, 0, 0).crossVectors(f, x), f));
        const curl = name === "순회" ? 0.5 : 0.2;
        for (let i = 1; i < 5; i += 1) for (const j of ["", "1", "2"]) {
          const fb = B[`${S}Finger${i}${j}`]; if (!fb) continue;
          const ax = fb.parent.worldToLocal(hand.localToWorld(x.clone())).sub(fb.parent.worldToLocal(hand.localToWorld(V(0, 0, 0)))).normalize();
          fb.quaternion.premultiply(qa.setFromAxisAngle(ax, -curl * (j ? 1.2 : 0.7) - (i - 1) * 0.03));
        }
        arm.shoulder.set(arm.side * p1.x, p1.y, p1.z);
        const before = arm.set;
        arm.set = (p) => { before(p); elbowAt(arm.shoulder, arm.to, p4.copy(arm.mid), a, b, arm.mid); };
        actor.arms.push({ arm, up, fore, hand, a, b, basis, tips: [0, 1, 2, 3, 4].map((i) => [B[`${S}Finger${i}1`], B[`${S}Finger${i}2`]]) });
      }
      actors.push(actor);
    }
    for (const [, g] of Object.entries(crew)) for (const a of g.userData.arms) if (a.want) place(a, _w.copy(a.want), a.palmDown);
  }
  // 뼈를 방 기준 회전 d만큼 돌린다 (원래 자세에서)
  const turnBone = (bone, restQ, d) => { bone.parent.getWorldQuaternion(qp); bone.quaternion.copy(qp).invert().multiply(d).multiply(qp).multiply(restQ); bone.updateMatrixWorld(true); };
  const inRoom = (x, y, z) => qa.copy(qg).multiply(qb.setFromEuler(eul.set(x, y, z))).multiply(qc.copy(qg).invert());
  function poseActors() {
    for (const A of actors) {
      const { g, B, rest, seed } = A; if (!g.visible) continue;
      const t = calm ? 0 : time + seed * 3, breath = Math.sin(t * 1.5), h = g.userData.head.rotation;
      g.updateMatrixWorld(true); g.getWorldQuaternion(qg);
      const q = (b) => rest.get(b).q;
      turnBone(B.Spine1, q(B.Spine1), inRoom(A.lean * 0.5 + Math.sin(t * 0.31) * 0.008, Math.sin(t * 0.23) * 0.015, Math.sin(t * 0.37) * 0.008));
      turnBone(B.Spine2, q(B.Spine2), inRoom(A.lean * 0.5 - breath * 0.012, 0, 0));
      const look = Math.sin(t * 0.43) * Math.sin(t * 0.19 + 1) * 0.1, pitch = h.x - A.lean + Math.sin(t * 0.6) * 0.012;
      turnBone(B.Neck, q(B.Neck), inRoom(pitch * 0.4, (h.y + look) * 0.4, h.z * 0.5));
      turnBone(B.Head, q(B.Head), inRoom(pitch * 0.6, (h.y + look) * 0.6, h.z * 0.5));
      const dart = Math.floor(t / 1.7 + seed), ex = Math.sin(dart * 12.9) * 0.14, ey = Math.sin(dart * 7.3) * 0.05 + clamp(pitch, 0, 0.5) * 0.35; // 눈은 가끔 빠르게 옮겨 간다
      B.Head.getWorldQuaternion(qp); p1.set(0, 1, 0).applyQuaternion(qg); p2.set(1, 0, 0).applyQuaternion(qg);
      for (const e of [B.LEye, B.REye]) turnBone(e, q(e), qa.setFromAxisAngle(p1, ex).multiply(qb.setFromAxisAngle(p2, ey)));
      const T = 3.2 + (seed % 2.1), b = t % T; // 눈 깜빡임
      const blink = calm ? 0 : b < 0.16 ? Math.sin((b / 0.16) * Math.PI) : 0;
      const lid = clamp(0.1 + pitch * 0.45, 0.1, 0.32); // 아래를 보면 눈꺼풀도 따라 내려온다
      A.meshes.head.morphTargetInfluences[0] = lid + (1 - lid) * blink;
      for (const { arm, up, fore, hand, a, b: lb, basis, tips } of A.arms) {
        up.getWorldPosition(p1); g.localToWorld(p2.copy(arm.to)); g.localToWorld(p3.copy(arm.mid));
        for (let pass = 0; pass < 3; pass += 1) { // 손가락 끝이 놓인 면보다 낮으면 손을 들어 다시 놓는다
        const k = elbowAt(p1, p2, p3, a, lb, p4);
        fore.position.copy(rest.get(fore).p).multiplyScalar(k); hand.position.copy(rest.get(hand).p).multiplyScalar(k);
        const aim = (bone, child, from, to) => {
          const r = bone === hand ? null : rest.get(bone).q; bone.parent.getWorldQuaternion(qp); qa.copy(qp).multiply(r);
          p5.copy(child.position).normalize().applyQuaternion(qa); p6.copy(to).sub(from).normalize();
          qb.setFromUnitVectors(p5, p6).multiply(qa); bone.quaternion.copy(qp.invert()).multiply(qb); bone.updateMatrixWorld(true);
        };
        aim(up, fore, p1, p4); aim(fore, hand, p4, p2);
        // 손바닥 방향은 계산용 손을 그대로 따른다
        arm.hand.updateWorldMatrix(true, false); arm.hand.matrixWorld.decompose(p5, qa, p6);
        hand.parent.getWorldQuaternion(qp); hand.quaternion.copy(qp.invert()).multiply(qa).multiply(qb.copy(basis).invert()); hand.updateMatrixWorld(true);
        let lift = 0;
        for (const [m, n] of tips) {
          n.getWorldPosition(p5); m.getWorldPosition(p6);
          for (const [x, y, z, c] of [[p5.x + (p5.x - p6.x) * 0.95, p5.y + (p5.y - p6.y) * 0.95, p5.z + (p5.z - p6.z) * 0.95, 0.009], [p6.x, p6.y, p6.z, 0.013]]) { const h0 = surfaceY(x, z); if (h0 > 0 && y < h0 + c && y > h0 - 0.12) lift = Math.max(lift, h0 + c - y); }
        }
        if (lift < 0.001) break;
        p2.y += lift;
        }
        if (g === surgeon && arm.side > 0 && tear.visible) { // 찢어진 장갑은 가운뎃손가락 끝에
          tips[2][1].getWorldPosition(p5); tips[2][0].getWorldPosition(p6); p6.subVectors(p5, p6).normalize();
          held.updateWorldMatrix(true, false); held.getWorldQuaternion(qp).invert();
          tear.position.copy(held.worldToLocal(p5.addScaledVector(p6, 0.013))); tear.quaternion.setFromUnitVectors(p4.set(0, 1, 0), p6.applyQuaternion(qp)); tear.scale.set(0.82, 0.62, 0.82);
        }
      }
    }
  }
  // 마취 장비
  const vcv = document.createElement("canvas"); vcv.width = 320; vcv.height = 192;
  const vctx = vcv.getContext("2d");
  const vtex = new THREE.CanvasTexture(vcv); vtex.colorSpace = THREE.SRGBColorSpace;
  const machine = anesthesiaMachine(new THREE.MeshBasicMaterial({ map: vtex })); machine.position.set(-1.95, 0, -1.9); machine.rotation.y = 0.75;
  const iv = ivPole(); iv.position.set(-1.38, 0, -0.28);
  headEnd.add(machine, iv);

  /* 기구대 (Mayo) */
  const mayo = new THREE.Group();
  mayo.position.set(0.72, 1.0, 0.02); mayo.rotation.y = -0.32;
  mayo.add(rbox(0.74, 0.014, 0.5, metal(0.3), 0.006, 0, -0.022, 0));
  mayo.add(rod(0.016, V(0.3, -0.03, 0.2), V(0.3, -0.95, 0.2), metal()), rod(0.016, V(0.3, -0.95, 0.2), V(-0.25, -0.97, 0.2), metal()), rod(0.016, V(0.3, -0.95, 0.2), V(0.3, -0.97, -0.25), metal()));
  scene.add(mayo);
  const lay = (obj, x, z, ry = 1.45, y = 0.006, parent = mayo) => { obj.position.set(x, y, z); obj.rotation.y = ry; parent.add(obj); return obj; };
  // 기구 차림은 or-tray.js (출처: docs/tray-layout.md)
  const trayTop = setTray(mayo);
  const { stack, trayScalpel } = trayTop;

  /* 두 번째 기구대 (추가 수술용). 평소에는 방 밖 */
  const table2 = new THREE.Group(); scene.add(table2);
  const t2cloth = cloth(0x2f7fb0, 3, "drape");
  table2.add(rbox(0.95, 0.014, 0.56, t2cloth, 0.006, 0, 0.93, 0), rbox(0.93, 0.03, 0.54, metal(0.35), 0.01, 0, 0.91, 0), rbox(0.9, 0.02, 0.5, metal(0.4), 0.01, 0, 0.25, 0));
  for (const s of [-1, 1]) { table2.add(rbox(0.95, 0.3, 0.006, t2cloth, 0.003, 0, 0.78, s * 0.282)); for (const x of [-0.43, 0.43]) table2.add(cyl(0.014, 0.88, metal(0.35), x, 0.47, s * 0.24), ball(0.032, plastic(0x23282b, 0.5), x, 0.032, s * 0.24)); }
  const sets = { ortho: new THREE.Group(), lap: new THREE.Group() };
  const on2 = (set, obj, x, z, ry = 0, y = 0.943) => lay(obj, x, z, ry, y, sets[set]);
  { // 외고정 세트: 드릴, 핀, 봉, 클램프
    const d = drill(false); d.scale.setScalar(1.2); on2("ortho", d, -0.28, 0.02, 0.3, 0.965);
    on2("ortho", exFix(0.3), 0.14, -0.13, 0, 0.975).rotation.x = Math.PI / 2;
    for (let i = 0; i < 5; i += 1) on2("ortho", rod(0.0035, V(-0.09, 0, 0), V(0.09, 0, 0), metal(0.2)), 0.12 + (i % 2) * 0.01, 0.05 + i * 0.025, 0, 0.945);
    for (let i = 0; i < 4; i += 1) on2("ortho", rbox(0.034, 0.026, 0.034, plastic(0x22282b, 0.35), 0.006), 0.32, -0.02 + i * 0.05, 0.3, 0.953);
    on2("ortho", rod(0.008, V(-0.2, 0, 0), V(0.2, 0, 0), mat(0x15191b, { roughness: 0.25 })), -0.02, 0.2, 0.05, 0.948);
    on2("ortho", rbox(0.3, 0.035, 0.2, metal(0.35), 0.01), -0.26, -0.15, 0, 0.955);
  }
  { // 개복 세트: 큰 견인기, 큰 거즈, 겸자 줄, 대야
    on2("lap", balfour(0.17, 0.08), -0.26, 0.04, 0.2, 0.945);
    for (let i = 0; i < 6; i += 1) on2("lap", lapSponge(false), 0.02, -0.13, 0.04 * (i % 3), 0.948 + i * 0.013);
    for (let i = 0; i < 7; i += 1) on2("lap", hemostat(0.16 + (i % 2) * 0.02), 0.0 + i * 0.036, 0.13, 1.5, 0.946);
    on2("lap", retractor(0.24), -0.27, -0.17, 0.1, 0.975); on2("lap", retractor(0.2), -0.27, -0.21, 0.05, 0.975);
    const basin = mesh(new THREE.CylinderGeometry(0.1, 0.075, 0.07, 28, 1, true), mat(C.metal, { metalness: 1, roughness: 0.2, side: THREE.DoubleSide })); on2("lap", basin, 0.33, -0.1, 0, 0.98);
  }
  const sutPack = (c) => group(rbox(0.1, 0.004, 0.07, plastic(0xf3f4f0, 0.5), 0.002), rbox(0.1, 0.005, 0.02, plastic(c, 0.5), 0.002, 0, 0.0005, -0.022));
  const bottle = (c) => { const b = group(cyl(0.045, 0.17, new THREE.MeshPhysicalMaterial({ color: 0xe6f3f8, roughness: 0.12, transparent: true, opacity: 0.5 }), 0, 0.085, 0), cyl(0.02, 0.035, plastic(c, 0.4), 0, 0.185, 0), rbox(0.07, 0.07, 0.002, plastic(0xf6f7f3, 0.6), 0.002, 0, 0.09, 0.045)); b.children[0].castShadow = false; return b; };
  const openTray = (c, w = 0.3, d = 0.2) => group(rbox(w, 0.008, d, plastic(c, 0.45), 0.004), rbox(w, 0.04, 0.008, plastic(c, 0.45), 0.003, 0, 0.02, d / 2), rbox(w, 0.04, 0.008, plastic(c, 0.45), 0.003, 0, 0.02, -d / 2), rbox(0.008, 0.04, d, plastic(c, 0.45), 0.003, w / 2, 0.02, 0), rbox(0.008, 0.04, d, plastic(c, 0.45), 0.003, -w / 2, 0.02, 0));
  sets.bowel = new THREE.Group(); sets.vessel = new THREE.Group(); sets.bile = new THREE.Group();
  { // 장 봉합 세트: 긴 장 겸자, 실, 식염수 통, 쓴 기구 통
    for (let i = 0; i < 4; i += 1) on2("bowel", hemostat(0.26), -0.3 + i * 0.045, 0.1, 1.5, 0.946);
    for (let i = 0; i < 3; i += 1) on2("bowel", sutPack(0x7b4fa0), -0.02 + i * 0.012, 0.12 - i * 0.01, 0.1 * i, 0.946 + i * 0.005);
    on2("bowel", needleHolder(0.19), 0.14, 0.12, 1.5, 0.946);
    on2("bowel", bottle(0x2f7fd0), 0.3, 0.12, 0, 0.94); on2("bowel", bottle(0x2f7fd0), 0.36, 0.0, 0.4, 0.94);
    const used = on2("bowel", openTray(0xc8322d, 0.32, 0.2), -0.02, -0.13, 0, 0.946); used.add(hemostat(0.16).rotateY(0.4).translateY(0.012), tweezers(0.15).rotateY(-0.3).translateY(0.014));
  }
  { // 혈관 세트: 작은 혈관 겸자, 가는 실, 색 고리, 석션
    for (let i = 0; i < 6; i += 1) on2("vessel", hemostat(0.1), -0.33 + i * 0.04, 0.12, 1.5, 0.946);
    for (let i = 0; i < 3; i += 1) on2("vessel", sutPack(0x2f7fd0), 0.0 + i * 0.012, 0.13 - i * 0.01, 0.1 * i, 0.946 + i * 0.005);
    [0xc8322d, 0x2d6ea8, 0xe8c14a].forEach((c, i) => { const l = mesh(new THREE.TorusGeometry(0.04, 0.0035, 6, 28), plastic(c, 0.4)); l.rotation.x = Math.PI / 2; l.scale.z = 1; on2("vessel", l, 0.2 + i * 0.07, 0.1 - (i % 2) * 0.05, 0, 0.948); l.rotation.x = Math.PI / 2; });
    on2("vessel", needleHolder(0.15), -0.25, -0.02, 0.1, 0.946);
    on2("vessel", tube([V(-0.2, 0, 0), V(-0.05, 0, 0.02), V(0.1, 0, -0.03), V(0.2, 0, 0.04), V(0.12, 0, 0.1), V(0, 0, 0.08)], 0.005, new THREE.MeshPhysicalMaterial({ color: 0xf0f4f2, roughness: 0.2, transparent: true, opacity: 0.7 }), 40), 0.0, -0.15, 0, 0.95);
    on2("vessel", rod(0.006, V(-0.12, 0, 0), V(0.06, 0, 0), metal(0.2), 0.003), -0.3, -0.15, 0, 0.95);
  }
  { // 복강경 봉합 세트: 긴 바늘 잡개, 봉합사, 배액관
    for (let i = 0; i < 2; i += 1) { const g = group(rod(0.0035, V(-0.2, 0, 0), V(0.18, 0, 0), metal(0.2)), rbox(0.09, 0.02, 0.03, plastic(0x23282b, 0.4), 0.008, -0.24, 0, 0), mesh(new THREE.TorusGeometry(0.014, 0.003, 6, 16), gold(), -0.28, 0, 0.02)); g.children[2].rotation.x = Math.PI / 2; on2("bile", g, -0.05, 0.14 - i * 0.07, 0.03 * i, 0.952); }
    for (let i = 0; i < 3; i += 1) on2("bile", sutPack(0x7b4fa0), 0.3 + i * 0.01, 0.12 - i * 0.012, 0.1 * i, 0.946 + i * 0.005);
    const drain = group(tube([V(-0.2, 0, 0), V(-0.05, 0, 0.05), V(0.08, 0, -0.02), V(0.16, 0, 0.05), V(0.06, 0, 0.11), V(-0.08, 0, 0.1)], 0.006, new THREE.MeshPhysicalMaterial({ color: 0xf4f1e6, roughness: 0.3, transparent: true, opacity: 0.85 }), 40), ball(0.045, new THREE.MeshPhysicalMaterial({ color: 0xeef2ee, roughness: 0.2, transparent: true, opacity: 0.6 }), -0.12, 0.02, 0.1));
    drain.children[1].scale.y = 0.6; on2("bile", drain, 0.05, -0.14, 0, 0.952);
  }
  table2.add(sets.ortho, sets.lap, sets.bowel, sets.vessel, sets.bile);
  const T2_OUT = V(4.0, 0, 1.2);
  const t2Spot = () => (ev.id === "em_abdomen" ? V(-1.12, 0, 0.12) : V(1.78, 0, -0.12));

  /* 상황마다 보였다 숨겼다 하는 물건 */
  const props = {};
  const prop = (name, obj, parent = scene) => { obj.visible = false; parent.add(obj); props[name] = obj; return obj; };
  const floorSpot = V(-0.62, 0.008, -0.02);
  // 알아볼 수 있게 실제보다 크게. 바늘에는 실이 달려 있다
  const bigNeedle = group(needle(4.5)); bigNeedle.add(tube([V(-0.072, 0, 0), V(-0.11, 0.0, 0.05), V(-0.06, 0, 0.12), V(-0.14, 0, 0.17), V(-0.1, 0, 0.24)], 0.0022, plastic(0x3b2a86, 0.5), 30));
  prop("needle", bigNeedle); prop("dropped", scissors(0.26));
  const spread = new THREE.Group();
  for (let i = 0; i < 9; i += 1) { const q = gauze(i % 2); q.position.set(-0.28 + (i % 3) * 0.1, 0.006, -0.2 + Math.floor(i / 3) * 0.1); q.rotation.y = Math.sin(i * 3) * 0.08; spread.add(q); }
  prop("spread", spread, mayo);
  const packet = group(rbox(0.13, 0.004, 0.09, plastic(C.white, 0.6), 0.002), rbox(0.13, 0.005, 0.022, plastic(0x7b4fa0, 0.5), 0.002, 0, 0.0005, -0.033));
  for (let i = 0; i < 8; i += 1) { const n = needle(0.65); n.position.set(-0.048 + (i % 4) * 0.032, 0.004, i < 4 ? 0 : 0.028); packet.add(n); }
  packet.position.set(0.285, 0.008, -0.06); prop("packet", packet, mayo);
  // 부러진 드릴: 짧아진 날과 떨어져 나간 조각
  const brokenDrill = drill(true); brokenDrill.add(rod(0.003, V(0.19, -0.01, 0.03), V(0.235, -0.01, 0.045), metal(0.2)));
  brokenDrill.position.set(-0.13, 0.026, -0.08); brokenDrill.rotation.y = 2.9; prop("drill", brokenDrill, mayo);
  const held = new THREE.Group(); surgeon.add(held);
  const tail = tube([V(0, 0.03, 0.09), V(0.02, -0.02, 0.12), V(-0.015, -0.07, 0.125), V(0.02, -0.12, 0.115), V(0.005, -0.17, 0.13)], 0.0026, plastic(0x3b2a86, 0.5));
  prop("tail", tail, held);
  const handScalpel = scalpel(); handScalpel.scale.setScalar(1.5); handScalpel.position.set(0, 0.03, 0.1); handScalpel.rotation.y = -Math.PI / 2; prop("scalpel", handScalpel, held);
  const cGauze = group(); for (let i = 0; i < 4; i += 1) { const q = gauze(); q.position.set(0, i * 0.007, i * 0.012); cGauze.add(q); }
  cGauze.position.set(0, 1.14, 0.4); cGauze.rotation.x = 0.9; prop("countGauze", cGauze, circulator);
  // 찢어진 장갑: 손가락 끝에 살색이 드러난다 (알아보게 조금 크게)
  const tear = group(mesh(new THREE.CapsuleGeometry(0.0125, 0.03, 6, 12), skinMat(0xd58f6e)), mesh(new THREE.TorusGeometry(0.0128, 0.004, 6, 16), plastic(0x8a8272, 0.6), 0, -0.022, 0));
  tear.rotation.x = Math.PI / 2 - 0.5; tear.position.set(0.012, 0.04, 0.135); prop("tear", tear, held);
  // 젖은 포장 세트
  const packWrap = cloth(0x2f6fb5, 2, "drape");
  const pack = group(rbox(0.22, 0.05, 0.15, packWrap, 0.012), rbox(0.05, 0.051, 0.012, plastic(0xe9dcae, 0.6), 0.003, 0.02, 0.001, 0.03), rbox(0.22, 0.004, 0.02, packWrap, 0.002, 0, 0.026, -0.02));
  const wet = mesh(new THREE.CircleGeometry(0.05, 24), new THREE.MeshPhysicalMaterial({ color: 0x143a66, roughness: 0.12, transparent: true, opacity: 0.8, clearcoat: 1 }), -0.065, 0.0262, 0.035); wet.rotation.x = -Math.PI / 2; wet.scale.set(1.1, 0.8, 1); wet.castShadow = false;
  const puddle = mesh(new THREE.CircleGeometry(0.045, 24), new THREE.MeshPhysicalMaterial({ color: 0xcfe6f2, roughness: 0.03, transparent: true, opacity: 0.45, clearcoat: 1 }), -0.13, -0.022, 0.06); puddle.rotation.x = -Math.PI / 2; puddle.castShadow = false;
  pack.add(wet, puddle); pack.position.set(-0.22, 0.03, -0.11); pack.rotation.y = 0.15; prop("pack", pack, mayo);
  // 이름표 없는 그릇과 이름표 있는 그릇
  const cup = (label) => {
    const c = group(mesh(new THREE.CylinderGeometry(0.038, 0.03, 0.05, 24, 1, true), mat(C.metal, { metalness: 1, roughness: 0.2, side: THREE.DoubleSide }), 0, 0.025, 0), cyl(0.03, 0.004, metal(0.2), 0, 0.002, 0));
    const liquid = mesh(new THREE.CircleGeometry(0.035, 24), new THREE.MeshPhysicalMaterial({ color: 0xd9eef6, roughness: 0.02, transparent: true, opacity: 0.6, clearcoat: 1 }), 0, 0.04, 0); liquid.rotation.x = -Math.PI / 2; liquid.castShadow = false; c.add(liquid);
    if (label) { const l = rbox(0.045, 0.026, 0.002, plastic(0xfafaf6, 0.7), 0.002, 0, 0.026, 0.037); l.add(rbox(0.03, 0.004, 0.0022, plastic(0x2a3235, 0.6), 0.001, 0, 0.004, 0.0003), rbox(0.022, 0.004, 0.0022, plastic(0x2a3235, 0.6), 0.001, -0.004, -0.005, 0.0003)); c.add(l); }
    return c;
  };
  const cups = group(cup(true), cup(false)); cups.children[0].position.x = -0.05; cups.children[1].position.x = 0.05; cups.scale.setScalar(1.25);
  cups.position.set(-0.23, 0.004, -0.1); prop("cups", cups, mayo);
  // 이름표가 빈 검체 통
  const jar = group(cyl(0.04, 0.085, new THREE.MeshPhysicalMaterial({ color: 0xe6f3f8, roughness: 0.1, transparent: true, opacity: 0.4 }), 0, 0, 0), cyl(0.042, 0.016, plastic(0xc8322d, 0.4), 0, 0.05, 0), cyl(0.036, 0.04, new THREE.MeshPhysicalMaterial({ color: 0xe8d9a8, roughness: 0.1, transparent: true, opacity: 0.55 }), 0, -0.02, 0), rbox(0.062, 0.045, 0.003, plastic(0xffffff, 0.7), 0.002, 0, 0.0, 0.041), ball(0.014, plastic(0xc98478, 0.5), 0.005, -0.028, 0));
  jar.children[0].castShadow = false; jar.scale.setScalar(1.5); jar.position.set(0.02, 1.2, 0.44); jar.rotation.x = 0.2; prop("jar", jar, circulator);
  // 쓰레기봉투 (방 왼쪽)
  const bagM = mat(0xe2b03f, { roughness: 0.38 });
  const sack = mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.62, 22, 6), bagM, 0, 0.42, 0);
  { const p = sack.geometry.attributes.position; for (let i = 0; i < p.count; i += 1) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.06 * Math.sin(a * 6 + p.getY(i) * 15); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } sack.geometry.computeVertexNormals(); }
  const hoop = mesh(new THREE.TorusGeometry(0.21, 0.013, 8, 30), metal(), 0, 0.7, 0); hoop.rotation.x = Math.PI / 2;
  const bag = group(sack, ball(0.06, bagM, 0, 0.78, 0), hoop, rbox(0.12, 0.09, 0.004, plastic(0x23282b, 0.5), 0.004, 0, 0.45, 0.2));
  for (let i = 0; i < 3; i += 1) { const a = i * 2.1; bag.add(rod(0.008, V(Math.cos(a) * 0.21, 0.7, Math.sin(a) * 0.21), V(Math.cos(a) * 0.24, 0.02, Math.sin(a) * 0.24), metal(0.35))); }
  bag.position.set(-1.72, 0, 0.12); scene.add(bag);

  /* 모니터 (왼쪽 앞) */
  const cv = document.createElement("canvas"); cv.width = 640; cv.height = 384;
  const ctx = cv.getContext("2d");
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.564), new THREE.MeshBasicMaterial({ map: tex })); screen.position.z = 0.031;
  const monitor = group(rbox(1.02, 0.64, 0.055, plastic(0x181f21, 0.35), 0.02), screen, rbox(0.12, 0.02, 0.01, glow(0x3fd07a, 0.9), 0.004, 0.4, -0.3, 0.03), rbox(0.2, 0.2, 0.1, plastic(0x2a3235, 0.4), 0.02, 0, 0, -0.07));
  monitor.position.set(-0.98, 1.92, -2.0); monitor.rotation.y = 0.38; monitor.rotation.x = -0.08;
  scene.add(noShadow(monitor)); room.add(noShadow(rod(0.025, V(-0.98, 1.92, -2.1), V(-0.98, 2.75, -2.1), plastic(0xe4e9e6, 0.35))), noShadow(rod(0.03, V(-0.98, 2.75, -2.1), V(0.2, RH, -1.0), plastic(0xe4e9e6, 0.35))));
  let monitorMode = "vital", beforeCut = false;

  const local = (parent, x, y, z) => () => parent.localToWorld(V(x, y, z));
  const targets = {
    floor: () => (fallen ? V(fallen.position.x, 0.008, fallen.position.z) : floorSpot.clone()), gauze_stack: local(mayo, -0.325, 0.04, -0.2), surgeon_hand: () => surgeon.localToWorld(surgeon.userData.arms[1].to.clone().add(V(0, 0, 0.06))),
    circulator: local(circulator, 0, 1.5, 0), instrument_table: local(mayo, 0, 0.02, 0), needle_counter: local(mayo, 0.3, 0.01, -0.17),
    monitor: local(monitor, 0, 0, 0), waste_bag: local(bag, 0, 0.55, 0), neutral_tray: local(mayo, -0.235, 0.01, 0.14),
    leg: () => rig.localToWorld(V(0.97, heightAt(...LEG) + 0.03, 0.12)), abdomen: () => rig.localToWorld(V(0.05, heightAt(...AB) + 0.02, 0)),
    surgical_site: () => (surgery === "fx_fixation" ? targets.leg() : targets.abdomen()),
    tray_view: local(mayo, -0.12, 0.02, -0.06),
    second_table: () => t2Spot().add(V(0, 0.96, 0)),
  };
  const radius = { floor: 0.13, gauze_stack: 0.1, surgeon_hand: 0.13, circulator: 0.3, instrument_table: 0.34, needle_counter: 0.13, monitor: 0.5, waste_bag: 0.36, neutral_tray: 0.14, leg: 0.24, abdomen: 0.27, surgical_site: 0.24, second_table: 0.42 };

  /* 시선 */
  const HOME = { lap_chole: 0.1, open_abdomen: 0.1, fx_fixation: -0.15 }; // 수술 부위 쪽을 보되, 반대쪽 부위는 고개를 돌려야 보인다
  const look = { yaw: 0.1, pitch: -0.42 };
  const goal = { yaw: 0.1, pitch: -0.42 };
  const wrap = () => { goal.yaw = clamp(goal.yaw, -1.75, 1.75); goal.pitch = clamp(goal.pitch, -1.25, 0.5); };
  const turn = (dx, dy) => { goal.yaw += dx; goal.pitch += dy; wrap(); };
  function anglesTo(name) {
    const d = point(name).sub(EYE);
    return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
  }
  // 아래쪽 선택지에 가리지 않도록 대상을 화면 가운데보다 조금 위에 둔다
  const lookAt = (name) => { const a = anglesTo(name); goal.yaw = a.yaw; goal.pitch = a.pitch - 0.16; wrap(); };
  let drag = null;
  const dom = renderer.domElement;
  dom.style.touchAction = "none";
  dom.addEventListener("pointerdown", (e) => { drag = [e.clientX, e.clientY]; dom.setPointerCapture(e.pointerId); });
  dom.addEventListener("pointermove", (e) => {
    if (!drag) return;
    turn((e.clientX - drag[0]) * 0.0034, (e.clientY - drag[1]) * 0.0034);
    drag = [e.clientX, e.clientY];
  });
  for (const t of ["pointerup", "pointercancel"]) dom.addEventListener(t, () => { drag = null; });

  /* 상황 연출 */
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let time = 0;
  let anim = null; // { t, dur, fn }
  let surgery = "lap_chole";
  const run = (dur, fn) => { anim = { t: 0, dur, fn }; fn(0); };
  // 추가 수술 이벤트: 단계 목표(step)를 lev가 부드럽게 따라간다
  const ev = { id: null, step: 0 };
  const lev = [0, 0, 0];
  const EVENTS = {
    em_leg: { set: "ortho", side: 1, team: "leg" }, em_abdomen: { set: "lap", side: -1, team: "abdomen" }, em_convert: { set: "lap", side: 1 },
    em_bowel: { set: "bowel", side: 1, sew: "abdomen" }, em_vessel: { set: "vessel", side: 1, sew: "leg" }, em_bile: { set: "bile", side: 1, sew: "scope" },
  };

  function clear() {
    anim = null; beforeCut = false;
    if (fallen) { phys?.remove(fallen); fallen = null; }
    for (const p of Object.values(props)) p.visible = false;
    helper.visible = relief.visible = false;
    bag.position.set(-1.72, 0, 0.12); bag.rotation.z = 0;
    stack.forEach((g) => { g.visible = true; });
    trayScalpel.visible = true;
    down(surgeon.userData.arms[0], REST_L); down(surgeon.userData.arms[1], REST_R); down(assistant.userData.arms[0], A_L); down(assistant.userData.arms[1], A_R);
    setPower(1);
    surgeon.userData.head.rotation.set(0.5, 0, 0); circulator.userData.head.rotation.set(0, 0, 0);
    monitorMode = surgery === "lap_chole" ? "scope" : "vital";
    ev.id = null; ev.step = 0; lev.fill(0);
    applyEvent();
  }
  function reach(to = V(0.16, 1.3, 0.98)) {
    const arm = surgeon.userData.arms[1];
    run(0.9, (k) => {
      place(arm, REST_R.clone().lerp(to, ease(k)), k < 0.6);
      arm.hand.rotation.z = Math.PI * (1 - ease(k));
      held.position.copy(arm.to); held.rotation.copy(arm.hand.rotation);
      surgeon.userData.head.rotation.set(0.5 - 0.3 * ease(k), 0, 0);
    });
  }
  // 떨어지는 물건: Rapier(Rust) 물리. 엔진이 아직 없거나 움직임 줄이기 설정이면 정해진 움직임으로 떨어뜨린다
  let phys = null, fallen = null;
  import("./or-physics.js").then(({ makePhysics }) => makePhysics({
    boxes: [{ at: [0.03, 0.48, TABLE_Z], size: [2, 0.96, 0.5] }, { at: [mayo.position.x, 0.985, mayo.position.z], size: [0.78, 0.02, 0.54], turn: mayo.rotation.y }],
    onHit: (obj, v) => hitListeners.forEach((f) => f(obj === props.needle ? "needle" : "metal", v)),
  })).then((p) => { phys = p; }).catch(() => {});
  const hitListeners = [];
  const fall = (obj, from) => {
    obj.visible = true;
    if (phys && !calm) {
      const b = new THREE.Box3(); obj.position.set(0, 0, 0); obj.rotation.set(0, 0, 0); obj.updateMatrixWorld(true); b.setFromObject(obj);
      const size = b.getSize(V(0, 0, 0)), mid = b.getCenter(V(0, 0, 0));
      fallen = obj;
      phys.drop(obj, { from: from.toArray(), to: floorSpot.toArray(), size: size.toArray(), mid: mid.toArray(), spin: [2.2, 1.4, 1.2], bounce: 0.32 });
      return;
    }
    run(0.75, (k) => {
      const q = k * k;
      obj.position.set(from.x + (floorSpot.x - from.x) * k, from.y + (floorSpot.y - from.y) * q, from.z + (floorSpot.z - from.z) * k);
      obj.rotation.set(k < 1 ? k * 9 : 0, k * 2.4, 0);
    });
  };
  const PLAY = {
    needle_drop: () => fall(props.needle, V(-0.1, 1.2, -0.3)),
    instrument_drop: () => fall(props.dropped, V(0, 1.22, -0.35)),
    gauze_low: () => stack.forEach((g, i) => { g.visible = i < 2; }),
    suture_tail: () => { props.tail.visible = true; reach(); },
    silent_hand: () => reach(), tool_needle: () => reach(), tool_bleeder: () => reach(), tool_skin: () => reach(),
    scalpel_return: () => { trayScalpel.visible = false; props.scalpel.visible = true; reach(); },
    count_interrupted: () => { props.countGauze.visible = true; circulator.userData.head.rotation.set(0.25, 0.5, 0); },
    count_mismatch: () => { stack.forEach((g) => { g.visible = false; }); props.spread.visible = true; trayScalpel.visible = false; },
    needle_packet: () => { props.packet.visible = true; },
    trash_out: () => { helper.visible = true; place(helper.userData.arms[1], V(0.3, 0.95, 0.42), false); run(1.6, (k) => { bag.position.set(-1.72 - 0.16 * ease(k), 0.14 * ease(k), 0.12); bag.rotation.z = 0.12 * ease(k); }); },
    shift_relief: () => { relief.visible = true; },
    drill_tip: () => { props.drill.visible = true; },
    lens_fog: () => { monitorMode = "fog"; },
    site_mark: () => { beforeCut = true; monitorMode = "vital"; applyEvent(); },
    glove_tear: () => { props.tear.visible = true; reach(V(0.14, 1.34, 1.08)); },
    lights_out: () => { // 1초에 한 번씩 세 번 깜빡이다 꺼진다. 움직임 줄이기 설정이면 바로 꺼진다
      if (calm) { setPower(0); return; }
      run(3.4, (k) => { const t = k * 3.4; setPower(t >= 3 ? 0 : t % 1 < 0.5 ? 1 : 0.12); });
    },
    wet_pack: () => { props.pack.visible = true; stack.forEach((g) => { g.visible = false; }); },
    unlabeled_cup: () => { props.cups.visible = true; },
    specimen_label: () => { props.jar.visible = true; circulator.userData.head.rotation.set(0.3, 0.45, 0); },
  };
  // 물건이 다른 곳에 있는 상황은 동그라미 위치를 그 물건에 맞춘다
  const exact = { drill_tip: local(mayo, -0.2, 0.02, -0.1), count_mismatch: local(mayo, -0.18, 0.01, -0.1), wet_pack: local(mayo, -0.22, 0.05, -0.11), unlabeled_cup: local(mayo, -0.23, 0.04, -0.1), specimen_label: local(circulator, 0.02, 1.22, 0.44) };
  const exactR = { wet_pack: 0.17, unlabeled_cup: 0.13, specimen_label: 0.14 };
  let override = null;
  const point = (name) => (name?.isVector3 ? name.clone() : override && override.name === name ? override.at() : (targets[name] ?? targets.instrument_table)());

  function setSurgery(id) {
    trayTop.show(id);
    surgery = id;
    const x = id === "fx_fixation" ? -0.92 : 0.03;
    rig.position.x = x; headEnd.position.x = x - 0.03;
    spot.target.position.x = 0.05; spot2.target.position.x = 0.3;
    clear();
    goal.yaw = HOME[id] ?? 0.1;
  }
  function play(id, target) {
    clear();
    override = exact[id] ? { name: target, at: exact[id], r: exactR[id] } : null;
    if (PLAY[id]) PLAY[id]();
  }
  function stage(id, step) {
    if (!EVENTS[id]) return;
    if (ev.id !== id) { lev.fill(0); override = null; }
    ev.id = id; ev.step = clamp(step | 0, 0, 3);
    if (calm) { for (let i = 0; i < 3; i += 1) lev[i] = ev.step > i ? 1 : 0; }
    applyEvent();
  }
  // 이벤트 진행도(lev)를 장면에 반영한다. 매 프레임 불러도 된다
  const vit = { hr: 72, sys: 118, dia: 76, spo2: 99, alarm: 0 };
  let posing = false;
  let bleed = 0, bile = 0, sew = 0, lastBody = "";
  function showField(f, k) { f.visible = k > 0.02; if (f.visible) f.scale.setScalar(0.4 + 0.6 * k); }
  function applyEvent() {
    const [s1, s2, s3] = lev.map(ease);
    const id = ev.id, E = EVENTS[id];
    // 1단계: 이상 신호
    bodyState.brk = id === "em_leg" ? s1 : 0;
    bodyState.swell = id === "em_abdomen" ? s1 * (1 - s3 * 0.45) : 0;
    const key = `${bodyState.brk.toFixed(3)}${bodyState.swell.toFixed(3)}`;
    if (key !== lastBody) { lastBody = key; relay(); }
    const st = id === "em_leg" ? s1 : id === "em_vessel" ? s1 * 0.62 : 0;
    paintStain(st);
    const a = id === "em_abdomen" ? s1 : 0;
    vit.hr = 72 + a * 58; vit.sys = 118 - a * 42; vit.dia = 76 - a * 30; vit.spo2 = 99 - a * 4; vit.alarm = a;
    bleed = id === "em_convert" ? s1 : 0;
    bile = id === "em_bile" ? s1 * (1 - s3 * 0.45) : 0; sew = id === "em_bile" ? s3 : 0;
    const bw = id === "em_bowel" ? s1 : 0;
    bowelPool.material.opacity = bw * 0.85; bowelPool.scale.set(0.03 + bw * 0.075, 0.012 + bw * 0.03, 1);
    const vs = id === "em_vessel" ? s1 : 0;
    legPool.material.opacity = vs * 0.9; legPool.scale.set(0.03 + vs * 0.1, 0.012 + vs * 0.028, 1);
    // 봉합 자세: 집도의와 보조의의 손이 수술 부위로 모인다. 혈관 손상 1단계에서는 집도의가 손으로 누른다
    const sk = E?.sew ? s3 : 0, press = id === "em_vessel" ? s1 * (1 - s3) : 0;
    pressGauze.visible = press > 0.3;
    sewKit.visible = sk > 0.4 && E.sew !== "scope";
    if (sk > 0.001 || press > 0.001) {
      const wob = calm ? 0 : 0.01;
      const to = (who, i, world, k, rest) => { const p = rest.clone().lerp(who.worldToLocal(world.clone()), k); down(who.userData.arms[i], p); };
      surgeon.updateMatrixWorld(); assistant.updateMatrixWorld();
      if (E.sew === "scope") { // 복강경 기구 손잡이를 잡고 움직인다
        const a = F.lap.localToWorld(V(-0.25 + Math.sin(time * 2.1) * wob * 2, 0.34, -0.17 + Math.cos(time * 1.7) * wob)), b = F.lap.localToWorld(V(0.25 + Math.cos(time * 1.9) * wob * 2, 0.36 + Math.sin(time * 2.4) * wob, -0.17));
        to(surgeon, 0, a, sk, REST_L); to(surgeon, 1, b, sk, REST_R);
      } else {
        const at = targets[E.sew]();
        if (sk > 0.001) sewKit.position.copy(rig.worldToLocal(at.clone())).add(V(0.02, 0.02, 0.02));
        const k = Math.max(sk, press);
        to(surgeon, 0, at.clone().add(V(-0.07 + Math.sin(time * 2.2) * wob, 0.07 + Math.cos(time * 3.1) * wob * sk, -0.03)), k, REST_L);
        to(surgeon, 1, at.clone().add(V(0.06 + Math.cos(time * 2.6) * wob * sk, 0.07 + Math.sin(time * 2.9) * wob * sk, -0.02)), k, REST_R);
        to(assistant, 0, at.clone().add(V(0.23, 0.09, -0.04)), sk, A_L); to(assistant, 1, at.clone().add(V(0.36, 0.1, 0.01)), sk, A_R);
      }
      posing = true;
    } else if (posing) { posing = false; down(surgeon.userData.arms[1], REST_R); down(assistant.userData.arms[0], A_L); down(assistant.userData.arms[1], A_R); }
    // 2단계: 두 번째 기구대가 들어온다
    for (const [k, g] of Object.entries(sets)) g.visible = E?.set === k;
    const spotAt = t2Spot();
    const from = id === "em_abdomen" ? V(-4.0, 0, 1.6) : T2_OUT;
    table2.position.copy(from).lerp(spotAt, s2); table2.rotation.y = (id === "em_abdomen" ? 1.25 : -1.2) + (1 - s2) * 0.5;
    table2.visible = s2 > 0.001;
    // 3단계: 추가 수술팀과 새 수술 부위
    const conv = id === "em_convert" ? s3 : 0;
    showField(F.lap, surgery === "lap_chole" && !beforeCut ? 1 - conv : 0);
    showField(F.skinAb, beforeCut && surgery !== "fx_fixation" ? 1 : 0); showField(F.skinLeg, beforeCut && surgery === "fx_fixation" ? 1 : 0);
    showField(F.open, surgery === "open_abdomen" ? (beforeCut ? 0 : 1) : surgery === "lap_chole" ? conv : id === "em_abdomen" ? s3 : 0);
    showField(F.fx, surgery === "fx_fixation" && !beforeCut ? 1 : 0);
    showField(F.exfix, id === "em_leg" && surgery !== "fx_fixation" ? s3 : 0);
    lead.visible = aide.visible = s3 > 0.001 && !!E?.team;
    for (const [p, x] of stand) p.position.x = x;
    if (E?.sew && E.sew !== "scope") assistant.position.x += 0.15 * sk; // 봉합할 때 집도의와 팔이 겹치지 않게
    if (lead.visible) {
      const at = targets[E.team]();
      // 추가 수술팀이 설 자리 가까이 있던 사람은 옆으로 비켜 선다
      const offs = E.side > 0 ? [0.16, 0.92] : [-0.2, 0.46];
      for (const [p, x] of stand) for (const off of offs) { const dx = x - (at.x + off * E.side); if (Math.abs(dx) < 0.62) p.position.x += (dx < 0 ? -1 : 1) * (0.62 - Math.abs(dx)) * s3; }
      if (Math.abs(assistant.position.x - surgeon.position.x) < 0.64) surgeon.position.x = assistant.position.x - 0.64 * Math.sign(assistant.position.x - surgeon.position.x); // 밀린 조수가 집도의와 겹치지 않게
      for (const [p] of stand) p.updateMatrixWorld();
      const door0 = V(E.side * 3.6, 0, -2.4);
      lead.position.copy(door0).lerp(V(at.x + offs[0] * E.side, 0, -1.38), s3); lead.rotation.y = (1 - s3) * -E.side * 1.2;
      aide.position.copy(door0).add(_w.set(E.side * 0.7, 0, -0.5)).lerp(V(at.x + offs[1] * E.side, 0, -1.22), s3); aide.rotation.y = -E.side * (0.55 + (1 - s3) * 0.8);
      // 서 있는 사람들 뒤로 지나가서 자리에 온 다음 앞으로 나온다
      const step2 = smooth(0.6, 1, s3), along = smooth(0, 0.7, s3);
      lead.position.set(door0.x + (at.x + offs[0] * E.side - door0.x) * along, 0, -2.4 + (2.4 - 1.38) * step2);
      aide.position.set(door0.x + E.side * 0.7 + (at.x + offs[1] * E.side - door0.x - E.side * 0.7) * along, 0, -2.4 + (2.4 - 1.22) * step2);
      lead.updateMatrixWorld(); aide.updateMatrixWorld();
      lead.userData.head.rotation.x = 0.5 * s3; aide.userData.head.rotation.x = 0.45 * s3;
      // 걸어 들어오는 동안은 손을 몸 앞에 모으고, 자리에 다 와서 환부로 뻗는다
      const reach = clamp((s3 - 0.8) / 0.2, 0, 1);
      handsTo(lead, at.clone().add(V(-0.04 * E.side, 0.06, 0)), 0.1, calm ? 0 : 0.012 * reach, reach);
      handsTo(aide, at.clone().add(V((E.side < 0 ? 0.36 : 0.52) * E.side, 0.15, -0.02)), 0.085, 0, reach);
    }
    if (conv > 0.5) monitorMode = "scope";
  }

  // 대상이 화면 어디에 보이는지. 화면 밖이면 어느 쪽으로 돌아야 하는지 알려 준다
  function project(name) {
    const p = point(name);
    const w = dom.clientWidth, h = dom.clientHeight;
    const cam = p.clone().applyMatrix4(camera.matrixWorldInverse);
    const n = p.clone().project(camera);
    const inFront = cam.z < 0;
    const x = (n.x * 0.5 + 0.5) * w, y = (-n.y * 0.5 + 0.5) * h;
    const r = inFront ? (((override && override.name === name && override.r) || radius[name] || 0.2) / -cam.z) * (h / 2) / Math.tan((camera.fov * Math.PI) / 360) : 0;
    const a = Math.atan2(-cam.y, cam.x); // 화면 기준 방향 (오른쪽 0, 아래 +)
    return { x, y, r, angle: a, visible: inFront && x > w * 0.06 && x < w * 0.94 && y > h * 0.08 && y < h * 0.78 };
  }

  /* 그리기와 품질 */
  let post = null, quality = small ? 2 : 1; // 접촉 그림자(0)는 무거워서 기본으로 켜지 않는다. setQuality(0)으로 켤 수 있다 // 0: 후처리 전부, 1: 화소 비율 낮춤 + 접촉 그림자 끔, 2: 후처리 없음
  // 0: 후처리 전부, 1: 접촉 그림자 끔, 2: 후처리 없음, 3: 화소 비율 1 + 작은 그림자
  const pixelRatio = () => Math.min(devicePixelRatio || 1, small ? (quality < 3 ? 2 : 1.5) : [1.5, 1.5, 1.25, 1][quality]);
  function applyQuality() {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setPixelRatio(pixelRatio()); renderer.setSize(w, h, false);
    if (quality === 3 && spot.shadow.mapSize.x > 1024) { spot.shadow.mapSize.set(1024, 1024); spot.shadow.map?.dispose(); spot.shadow.map = null; }
    if (post) { post.ao.enabled = quality === 0; post.setSize(w, h, pixelRatio()); }
  }
  if (!small) import("./or-scene-post.js").then((m) => { post = m.makePost(renderer, scene, camera); applyQuality(); }).catch(() => { post = null; });
  let slow = 0, warm = 0, locked = false;
  import("./vendor/loaders/GLTFLoader.js").then(async ({ GLTFLoader }) => {
    const load = async (name) => { const g = await new GLTFLoader().loadAsync(`models/${name}.glb`); let geo = null; g.scene.traverse((m) => { if (m.isMesh && !geo) geo = m.geometry; }); return geo; };
    // 사람 부품 한 묶음(people.glb)을 먼저 쓰고, 없으면 예전 가운·손 모델, 그것도 없으면 도형 그대로
    const people = await new GLTFLoader().loadAsync("models/people.glb").then((g) => {
      const P = {};
      for (const node of g.scene.children) { const parts = (P[node.name] = {}); node.traverse((m) => { if (m.isMesh) parts[m.material.name] = m.geometry; }); }
      return P.gown && P.head_a ? P : null;
    }).catch(() => null);
    if (people) {
      useModels({ people });
      // 뼈대가 있는 사람. 못 불러오면 위의 모델 그대로 쓴다
      const [a, b, c, { clone }] = await Promise.all([..."abc"].map((k) => new GLTFLoader().loadAsync(`models/rb_${k}.glb`)).concat(import("./vendor/utils/SkeletonUtils.js")));
      usePeopleRig({ a, b, c }, clone); return;
    }
    const [gown, hand] = await Promise.all([load("gown").catch(() => null), load("hand").catch(() => null)]);
    useModels({ gown, hand });
  }).catch(() => {});

  const listeners = [];
  let drawn = 0, shadowAt = -1;
  const myHands = makeHands(camera, { calm }); scene.add(camera); // 내 두 손 (or-hands.js)
  // 화면 좌표가 기구대 윗면의 어디인지. 도구를 직접 집을 때 쓴다
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), trayPlane = new THREE.Plane(), trayHit = V(0, 0, 0);
  function trayAt(x, y) {
    ndc.set((x / dom.clientWidth) * 2 - 1, 1 - (y / dom.clientHeight) * 2);
    ray.setFromCamera(ndc, camera);
    trayPlane.setFromNormalAndCoplanarPoint(V(0, 1, 0), mayo.localToWorld(V(0, 0.012, 0)));
    const hit = ray.ray.intersectPlane(trayPlane, trayHit);
    if (!hit) return { tool: null, at: ray.ray.at(0.8, V(0, 0, 0)) };
    const l = mayo.worldToLocal(hit.clone()), on = Math.abs(l.x) < 0.42 && Math.abs(l.z) < 0.3;
    return { tool: on ? trayTop.pickAt(l.x, l.z) : null, at: on ? hit.clone() : ray.ray.at(Math.min(0.85, hit.distanceTo(camera.position)), V(0, 0, 0)) };
  }
  const surgeonPalm = () => targets.surgeon_hand();
  function step(dt) {
    time += dt;
    const k = calm ? 1 : 1 - Math.exp(-dt * 7);
    look.yaw += (goal.yaw - look.yaw) * k; look.pitch += (goal.pitch - look.pitch) * k;
    camera.rotation.set(look.pitch, look.yaw, 0);
    camera.position.set(EYE.x, EYE.y + (calm ? 0 : Math.sin(time * 1.4) * 0.004), EYE.z);
    if (anim) {
      anim.t += dt;
      const p = Math.min(1, anim.t / anim.dur);
      anim.fn(p);
      if (p === 1) anim = null;
    }
    phys?.update(dt);
    if (ev.id) {
      const rate = [ev.id === "em_vessel" ? 0.7 : 0.32, 0.8, 0.9]; // 이상 신호는 천천히 번진다 (혈관 손상은 빠르게)
      let moving = false;
      for (let i = 0; i < 3; i += 1) {
        const to = ev.step > i ? 1 : 0;
        if (lev[i] !== to) { lev[i] = calm ? to : clamp(lev[i] + Math.sign(to - lev[i]) * dt * rate[i], 0, 1); moving = true; }
      }
      if (moving || lead.visible || posing) applyEvent();
    }
    if (!calm) {
      const arm = surgeon.userData.arms[0];
      if (!posing) down(arm, REST_L.clone().add(V(Math.sin(time * 1.7) * 0.012, 0, Math.cos(time * 1.3) * 0.01)));
      assistant.userData.head.rotation.y = Math.sin(time * 0.5) * 0.12;
      anesth.userData.head.rotation.y = Math.sin(time * 0.3) * 0.25;
      livePeople(time);
      settle(); frameNo += 1;
      machine.userData.bellows.scale.y = 1 + Math.sin(time * 1.6) * 0.5; machine.userData.bellows.position.y = 1.0 + machine.userData.bellows.scale.y * 0.04;
    }
    if (time - drawn > 0.045) { // 모니터는 초당 20번쯤만 다시 그린다
      drawn = time;
      if (monitorMode === "vital") drawVitals(ctx, time, vit); else drawScope(ctx, time, monitorMode === "fog", bleed, bile, sew);
      tex.needsUpdate = true;
      drawVitals(vctx, time, vit); vtex.needsUpdate = true;
      if (Math.floor(time) !== Math.floor(time - 0.05)) clock.userData.draw();
    }
    myHands.update(dt, look.pitch);
    if (actors.length) poseActors();
    scene.updateMatrixWorld(); camera.updateMatrixWorld();
    if (time - shadowAt > 0.05 || time < shadowAt) { shadowAt = time; renderer.shadowMap.needsUpdate = true; } // 그림자는 초당 20번까지만 다시 그린다
    renderer.info.reset();
    if (post && quality < 2) post.render(); else renderer.render(scene, camera);
    listeners.forEach((f) => f());
  }
  function resize() {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    applyQuality();
    camera.aspect = w / h;
    camera.fov = w < h ? 76 : 62; // 세로 화면에서는 넓게 본다
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const raw = now - last; last = now;
    step(clamp(raw / 1000, 0, 0.1));
    // 느리면 품질을 한 단계씩 낮춘다. 처음 2초(셰이더 준비)와 가려진 탭은 세지 않는다
    warm += raw;
    if (warm < 2500 || document.hidden || raw > 250) { slow = 0; return; }
    slow = raw > 24 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 45 && quality < 3 && !locked) { quality += 1; slow = 0; warm = 1500; applyQuality(); }
  });

  built = true;
  /* 움직이지 않는 것은 재질별로 합친다 (그리기 횟수 줄이기) */
  for (const o of [...stack, trayScalpel, ...Object.values(trayTop.sets), ...Object.values(props), machine.userData.bellows, drape, sewKit, ...Object.values(F), bowelPool, legPool, pressGauze, anesth, ...Object.values(sets), ...patchMeshes]) o.userData.live = true;
  scene.updateMatrixWorld(true);
  for (const f of Object.values(F)) { f.visible = true; f.scale.setScalar(1); }
  for (const o of [room, rig, headEnd, mayo, table2, bag, monitor, sewKit, ...Object.values(sets), ...Object.values(F), ...Object.values(props), ...Object.values(trayTop.sets), ...stack]) { const live = o.userData.live; o.userData.live = false; bake(o); o.userData.live = live; }
  room.matrixAutoUpdate = false; room.updateMatrix();
  scene.matrixWorldAutoUpdate = false; // step에서 한 번만 갱신한다
  renderer.shadowMap.autoUpdate = false;

  setSurgery("lap_chole");
  look.yaw = goal.yaw;
  return {
    hands: myHands, trayAt, surgeonPalm, setSurgery, play, stage, clear, lookAt, turn, project, step, resize,
    home() { goal.yaw = HOME[surgery] ?? 0.1; goal.pitch = -0.42; },
    onFrame(f) { listeners.push(f); },
    onHit(f) { hitListeners.push(f); }, // 떨어진 물건이 부딪힐 때 (종류, 세기)
    // 수술 중 안경 화면(live.js)에서 쓴다. 진행 중인 장면을 지우지 않고 손만 내민다
    handOut() { reach(); }, handBack() { const arm = surgeon.userData.arms[1]; run(0.8, (k) => place(arm, V(0.16, 1.3, 0.98).lerp(REST_R, ease(k)), k > 0.5)); },
    at: point, trayPoint: (x, z, y = 0.02) => mayo.localToWorld(V(x, y, z)), liveTray(on) { trayTop.live(on); },
    manual() { renderer.setAnimationLoop(null); }, // 녹화할 때는 한 장씩 직접 그린다
    get quality() { return quality; },
    setQuality(q) { quality = q; locked = true; applyQuality(); },
    penetration,
    stats() { return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, pr: pixelRatio(), quality }; },
  };
}
