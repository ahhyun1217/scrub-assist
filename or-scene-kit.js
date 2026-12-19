// 수술실 장면의 부품: 절차적 질감, 재질, 기구, 사람, 방 소품.
// 외부 모델과 이미지는 쓰지 않는다. 모두 코드로 만든다.
import * as THREE from "three";
import { RoundedBoxGeometry } from "./vendor/RoundedBoxGeometry.js";
import { mergeGeometries } from "./vendor/utils/BufferGeometryUtils.js";

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const UP = V(0, 1, 0);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const C = {
  wall: 0x9fb3ae, wall2: 0x8aa19c, floor: 0x6f8580, drape: 0x2a7f78, drape2: 0x3a9a90, gown: 0x4a9c94, gown2: 0x5b83ad,
  cap: 0x2f7a74, mask: 0xcfe6ee, skin: 0xd9a583, glove: 0xc9c0a6, white: 0xf3f4f0, dark: 0x1d2725,
  metal: 0xd4dade, blood: 0x8f1f22, iodine: 0xc48a52, blue: 0x2d6ea8, red: 0xc8322d, yellow: 0xe8c14a,
};

/* ---------- 절차적 질감 ---------- */

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
// 이어 붙여도 티가 안 나는 격자 잡음
function tileNoise(n) {
  const g = new Float32Array(n * n).map(() => rnd());
  return (u, v) => {
    const x = ((u % 1) + 1) % 1 * n, y = ((v % 1) + 1) % 1 * n;
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const at = (i, j) => g[((j + n) % n) * n + ((i + n) % n)];
    return (at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy;
  };
}
// 높이 함수에서 normal 맵을 만든다
function normalTex(size, height, strength) {
  const cv = document.createElement("canvas"); cv.width = cv.height = size;
  const ctx = cv.getContext("2d");
  const img = ctx.createImageData(size, size);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) h[y * size + x] = height(x / size, y / size);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    img.data[i] = (-dx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
function paintTex(size, paint, repeat = 1) {
  const cv = document.createElement("canvas"); cv.width = cv.height = size;
  paint(cv.getContext("2d"), size);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 4;
  return t;
}

const TEX = {};
export function textures() {
  if (TEX.fabric) return TEX;
  const n1 = tileNoise(8), n2 = tileNoise(24), n3 = tileNoise(5);
  // 부직포: 굵은 주름 + 눌린 점 무늬 + 잔결
  TEX.fabric = normalTex(256, (u, v) => {
    const fold = Math.sin((u * 3 + n3(u, v) * 1.2) * Math.PI * 2) * 0.5 + Math.sin((v * 2 + u * 1 + n1(u, v) * 0.9) * Math.PI * 2) * 0.35;
    const dots = 0;
    return fold * 0.55 + n1(u, v) * 0.5 + n2(u, v) * 0.16 + dots + rnd() * 0.03;
  }, 2.0);
  // 수술포: 넓고 느린 주름
  TEX.drape = normalTex(256, (u, v) => {
    const w = n3(u, v) * 1.6;
    return Math.sin((u * 2 + v + w) * Math.PI * 2) * 0.5 + Math.sin((v * 3 - u + w * 0.7) * Math.PI * 2) * 0.3 + n1(u, v) * 0.6 + n2(u, v) * 0.12
      + rnd() * 0.02;
  }, 1.6);
  // 마스크 주름 (가로 줄)
  TEX.pleat = normalTex(64, (u, v) => Math.sin(v * Math.PI * 2 * 3) * 0.6 + n2(u, v) * 0.1, 1.0);
  // 거즈 올
  TEX.weave = normalTex(64, (u, v) => Math.abs(Math.sin(u * Math.PI * 8)) * 0.5 + Math.abs(Math.sin(v * Math.PI * 8)) * 0.5, 2.2);
  // 바닥: 잔 점이 박힌 비닐 장판
  TEX.floor = paintTex(256, (ctx, s) => {
    ctx.fillStyle = "#7c918c"; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i += 1) {
      ctx.fillStyle = ["rgba(255,255,255,.10)", "rgba(20,40,38,.12)", "rgba(180,205,200,.12)"][i % 3];
      ctx.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 2, 1 + rnd() * 2);
    }
  }, 7);
  // 벽 패널: 이음매
  TEX.wall = paintTex(256, (ctx, s) => {
    ctx.fillStyle = "#a9bdb7"; ctx.fillRect(0, 0, s, s);
    const g = ctx.createLinearGradient(0, 0, 0, s); g.addColorStop(0, "rgba(255,255,255,.07)"); g.addColorStop(1, "rgba(0,20,18,.10)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = "rgba(30,55,50,.42)"; ctx.fillRect(0, 0, 2, s); ctx.fillRect(0, s * 0.5, s, 2);
    ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.fillRect(2, 0, 1, s); ctx.fillRect(0, s * 0.5 + 2, s, 1);
  }, 1);
  // 번지는 피 얼룩 (가장자리가 고르지 않게)
  TEX.stain = paintTex(128, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    for (let i = 0; i < 26; i += 1) {
      const a = rnd() * 7, d = rnd() * s * 0.2, r = s * (0.1 + rnd() * 0.16);
      const x = s / 2 + Math.cos(a) * d, y = s / 2 + Math.sin(a) * d * 0.8;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(110,14,18,.55)"); g.addColorStop(0.7, "rgba(120,18,22,.4)"); g.addColorStop(1, "rgba(120,18,22,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
  });
  TEX.stain.wrapS = TEX.stain.wrapT = THREE.ClampToEdgeWrapping;
  return TEX;
}

/* ---------- 재질 ---------- */

export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
const cache = {};
const keep = (k, make) => (cache[k] ??= make());
export const metal = (rough = 0.22) => keep(`m${rough}`, () => mat(C.metal, { metalness: 1, roughness: rough, envMapIntensity: 1.6 }));
export const gold = () => keep("gold", () => mat(0xd9b45a, { metalness: 1, roughness: 0.3, envMapIntensity: 1.5 }));
export const plastic = (color, rough = 0.45) => keep(`p${color}${rough}`, () => mat(color, { roughness: rough }));
export function cloth(color, repeat = 3, tex = "fabric") {
  return keep(`c${color}${repeat}${tex}`, () => {
    const n = textures()[tex].clone(); n.repeat.set(repeat, repeat); n.needsUpdate = true;
    return new THREE.MeshPhysicalMaterial({ color, roughness: 0.92, normalMap: n, normalScale: new THREE.Vector2(0.55, 0.55), sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.5) });
  });
}
export const latex = (color = C.glove) => keep(`l${color}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.48, clearcoat: 0.2, clearcoatRoughness: 0.5 }));
export const skinMat = (color = C.skin) => keep(`s${color}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.62, sheen: 0.3, sheenColor: new THREE.Color(0xff9a80) }));
export const glow = (color, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });

/* ---------- 도형 ---------- */

export function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
export const rbox = (w, h, d, m, r = 0.02, ...p) => mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)), m, ...p);
export const ball = (r, m, ...p) => mesh(new THREE.SphereGeometry(r, 24, 16), m, ...p);
export const cyl = (r, h, m, ...p) => mesh(new THREE.CylinderGeometry(r, r, h, 20), m, ...p);
export const group = (...kids) => { const g = new THREE.Group(); kids.forEach((k) => g.add(k)); return g; };
export const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; }); return o; };
export function setRod(m, a, b) {
  const d = b.clone().sub(a);
  const len = d.length() || 1e-4;
  m.position.copy(a).addScaledVector(d, 0.5);
  m.scale.set(1, len, 1);
  m.quaternion.setFromUnitVectors(UP, d.divideScalar(len));
}
export function rod(r, a, b, material, r2 = r) {
  const m = mesh(new THREE.CylinderGeometry(r2, r, 1, 12), material);
  setRod(m, a, b);
  return m;
}
export function tube(points, r, material, seg = 40) {
  return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), seg, r, 8), material);
}

// 움직이지 않는 조각들을 재질별로 한 덩어리로 합쳐 그리기 횟수를 줄인다.
// root 안에서만 합치므로 root 자체는 옮기거나 숨겨도 된다. userData.live인 물체와 그 아래는 건드리지 않는다
export function bake(root) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(), m4 = new THREE.Matrix4();
  const buckets = new Map(), gone = [];
  const walk = (o) => {
    if (o !== root && (o.userData.live || !o.visible)) return;
    if (o.isMesh && o !== root && !Array.isArray(o.material) && o.geometry.attributes.normal && o.geometry.attributes.uv && o.matrixWorld.determinant() > 0) {
      const key = `${o.material.uuid}${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
      if (!buckets.has(key)) buckets.set(key, { m: o.material, c: o.castShadow, r: o.receiveShadow, g: [] });
      const c = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const name of Object.keys(c.attributes)) if (name !== "position" && name !== "normal" && name !== "uv") c.deleteAttribute(name);
      c.clearGroups(); c.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
      buckets.get(key).g.push(c); gone.push(o);
    }
    for (const kid of o.children) walk(kid);
  };
  walk(root);
  for (const o of gone) { if (o.children.length) { o.geometry = new THREE.BufferGeometry(); o.castShadow = false; } else o.removeFromParent(); }
  for (const b of buckets.values()) {
    const geo = mergeGeometries(b.g, false);
    if (!geo) continue;
    const m = new THREE.Mesh(geo, b.m); m.castShadow = b.c; m.receiveShadow = b.r; m.matrixAutoUpdate = false; m.userData.live = true;
    root.add(m);
  }
  return root;
}

/* ---------- 기구. 길이 방향은 x축, 바닥에 놓인 자세. 실루엣으로 구분되게 ---------- */

// 손가락 고리가 달린 기구의 공통 뼈대
function ringed(len, { pivot = 0.7, jaw = "clamp", rings = metal(), open = 0.0007 } = {}) {
  const m = metal();
  const g = new THREE.Group();
  const px = -len / 2 + len * pivot;
  for (const s of [-1, 1]) {
    const ring = mesh(new THREE.TorusGeometry(0.0115, 0.0028, 8, 20), rings, -len / 2 + 0.0115, 0, s * 0.017); ring.rotation.x = Math.PI / 2;
    g.add(ring, rod(0.0026, V(-len / 2 + 0.022, 0, s * 0.013), V(px, 0, 0), m));
    if (jaw === "scissor") {
      const blade = mesh(new THREE.CylinderGeometry(0.0006, 0.0048, 1, 4), m); setRod(blade, V(px, 0, 0), V(len / 2, 0, -s * open * 3));
      g.add(blade);
    } else if (jaw === "holder") {
      g.add(rod(0.0036, V(px, 0, 0), V(len / 2, 0, -s * 0.001), m, 0.0026));
    } else {
      g.add(rod(0.0024, V(px, 0, 0), V(len / 2 - 0.012, 0, -s * 0.0012), m, 0.0018), rod(0.0018, V(len / 2 - 0.012, 0, -s * 0.0012), V(len / 2, 0.006, -s * 0.001), m, 0.0012));
    }
    if (jaw !== "scissor") g.add(rbox(0.004, 0.003, 0.012, m, 0.001, -len / 2 + 0.03, 0, s * 0.006)); // 잠금 톱니
  }
  g.add(cyl(0.0052, 0.0052, m, px, 0, 0));
  return g;
}
export const scissors = (len = 0.17) => ringed(len, { pivot: 0.56, jaw: "scissor" });
export const hemostat = (len = 0.15) => ringed(len, { pivot: 0.72 });
export const needleHolder = (len = 0.17) => ringed(len, { pivot: 0.84, jaw: "holder", rings: gold() });
// 핀셋: 끝이 벌어진 두 장의 판
export function tweezers(len = 0.15) {
  const m = metal(0.3);
  const leaf = (s) => { const b = rbox(len, 0.0016, 0.009, m, 0.0007, 0, 0, 0); b.geometry.translate(len / 2, 0, 0); b.position.set(-len / 2, 0.004, 0); b.rotation.x = Math.PI / 2; b.rotation.y = s * 0.05; return b; };
  return group(leaf(1), leaf(-1), rbox(0.02, 0.009, 0.006, m, 0.002, -len / 2 + 0.008, 0.004, 0));
}
export function scalpel() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.004); s.lineTo(0.03, -0.0045); s.quadraticCurveTo(0.044, -0.003, 0.046, 0.004); s.lineTo(0.012, 0.0045); s.lineTo(0, 0.002); s.closePath();
  const blade = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.0006, bevelEnabled: false }), mat(0xf2f6f8, { metalness: 1, roughness: 0.12, envMapIntensity: 2 }), 0.062, 0, 0);
  blade.rotation.x = -Math.PI / 2;
  const g = group(rbox(0.125, 0.004, 0.0095, metal(0.35), 0.0015), blade);
  for (let i = 0; i < 6; i += 1) g.add(rbox(0.003, 0.005, 0.0098, metal(0.5), 0.001, 0.02 + i * 0.007, 0, 0));
  return g;
}
export function needle(scale = 1) {
  const t = mesh(new THREE.TorusGeometry(0.016 * scale, 0.0016 * scale, 8, 24, Math.PI * 1.1), metal(0.15));
  t.rotation.x = -Math.PI / 2;
  return t;
}
export function drill(short) {
  const body = plastic(0x3d4a52, 0.38), trim = plastic(0xe0a23a, 0.4);
  const barrel = cyl(0.021, 0.13, body); barrel.rotation.z = Math.PI / 2;
  const grip = rbox(0.034, 0.1, 0.03, body, 0.012, -0.03, -0.055, 0); grip.rotation.z = -0.22;
  const battery = rbox(0.06, 0.03, 0.04, plastic(0x23292c, 0.5), 0.008, -0.04, -0.112, 0);
  const chuck = mesh(new THREE.CylinderGeometry(0.009, 0.016, 0.03, 16), metal(0.3), 0.08, 0, 0); chuck.rotation.z = -Math.PI / 2;
  const end = short ? 0.125 : 0.21;
  const g = group(barrel, grip, battery, chuck, rbox(0.012, 0.02, 0.008, trim, 0.003, -0.008, -0.026, 0), rod(0.0028, V(0.09, 0, 0), V(end, 0, 0), metal(0.2)));
  g.rotation.x = Math.PI / 2; // 옆으로 눕힌다
  return group(g);
}
export function gauze(used, size = 0.085) {
  const m = keep(`g${used}`, () => { const n = textures().weave.clone(); n.repeat.set(10, 10); n.needsUpdate = true; return mat(used ? 0xc9706c : C.white, { roughness: 1, normalMap: n }); });
  return group(rbox(size, 0.006, size, m, 0.003), rbox(size, 0.0064, size * 0.06, plastic(C.blue), 0.001, 0, 0.0003, size * 0.18));
}
// 개복용 큰 거즈 (끈 고리가 달림)
export function lapSponge(used) {
  const g = gauze(used, 0.16); g.scale.y = 2.2;
  g.add(tube([V(0.08, 0, 0.05), V(0.12, 0.004, 0.06), V(0.13, 0.004, 0.02), V(0.08, 0, 0.03)], 0.0025, plastic(C.blue), 12));
  return g;
}
// 손으로 드는 견인기 (양 끝이 꺾인 납작한 판)
export function retractor(len = 0.2) {
  const m = metal(0.25);
  return group(rbox(len, 0.003, 0.016, m, 0.001), rbox(0.003, 0.03, 0.02, m, 0.001, len / 2, -0.014, 0), rbox(0.003, 0.02, 0.016, m, 0.001, -len / 2, 0.009, 0), rbox(0.022, 0.003, 0.02, m, 0.001, len / 2 + 0.01, -0.029, 0));
}
// 벌려 고정하는 견인기 (두 팔과 가로대)
export function balfour(w = 0.15, d = 0.1) {
  const m = metal(0.2);
  const g = group(rbox(0.012, 0.008, d * 2 + 0.06, m, 0.003, w / 2 + 0.035, 0.012, 0));
  for (const s of [-1, 1]) {
    g.add(rod(0.0045, V(w / 2 + 0.035, 0.012, s * d), V(-w / 2, 0.012, s * d), m), rbox(0.022, 0.016, 0.02, m, 0.004, w / 2 + 0.035, 0.014, s * d));
    for (const x of [-w / 3, 0, w / 3]) {
      const loop = mesh(new THREE.TorusGeometry(0.02, 0.003, 6, 14, Math.PI), m, x * 0.9 - 0.01, 0.004, s * (d - 0.012)); loop.rotation.set(Math.PI / 2 + s * 0.5, 0, 0);
      g.add(loop);
    }
  }
  return g;
}
// 외고정장치: 핀 4개, 클램프, 봉
export function exFix(len = 0.3) {
  const m = metal(0.2), dark = plastic(0x22282b, 0.35), carbon = mat(0x15191b, { roughness: 0.25, metalness: 0.3 });
  const g = new THREE.Group();
  [-0.42, -0.24, 0.24, 0.42].forEach((k) => {
    const x = k * len;
    g.add(rod(0.0032, V(x, -0.03, 0), V(x, 0.125, 0), m), rbox(0.03, 0.024, 0.03, dark, 0.005, x, 0.1, 0.004), cyl(0.006, 0.012, plastic(0xd8a332), x, 0.115, 0.012));
  });
  g.add(rod(0.0075, V(-len * 0.56, 0.1, 0.014), V(len * 0.56, 0.1, 0.014), carbon));
  return g;
}

/* ---------- 사람. 앞은 +z ---------- */

// 손바닥이 위를 보는 손. 손끝은 +z. 손가락은 두 마디로 자연스럽게 굽힌다
function makeHand(m, side) {
  const g = group(rbox(0.074, 0.024, 0.08, m, 0.011, 0, 0, 0.038));
  const finger = (x, z, l, r, curl, yaw = 0) => {
    const base = new THREE.Group(); base.position.set(x, 0.002, z); base.rotation.set(-curl, yaw, 0);
    const a = mesh(new THREE.CapsuleGeometry(r, l, 4, 10), m, 0, 0, l / 2); a.rotation.x = Math.PI / 2;
    const mid = new THREE.Group(); mid.position.z = l + r * 0.4; mid.rotation.x = -curl * 1.5;
    const b = mesh(new THREE.CapsuleGeometry(r * 0.9, l * 0.95, 4, 10), m, 0, 0, l * 0.48); b.rotation.x = Math.PI / 2;
    mid.add(b); base.add(a, mid); g.add(base);
  };
  [[-0.027, 0.034, 0.3], [-0.009, 0.039, 0.24], [0.009, 0.037, 0.27], [0.027, 0.029, 0.36]].forEach(([x, l, c]) => finger(x * (side > 0 ? 1 : -1), 0.078, l, 0.0086, c));
  finger(side * -0.036, 0.022, 0.03, 0.0098, 0.25, side * -0.85);
  return g;
}

// Blender로 만든 모델(가운 몸통, 손)이 준비되면 기본 도형과 바꾼다. 못 불러오면 도형 그대로 쓴다
const swaps = { gown: [], hand: [], who: [] };
const swapHand = (geo) => { for (const { g, m, side } of swaps.hand) { g.clear(); const h = mesh(geo, m, 0, 0, -0.035); h.scale.set(side > 0 ? -1.05 : 1.05, 1.05, 1.05); g.add(h); g.userData.geo = geo; } };
// people: { 노드 이름: { 재질 이름: geometry } } (tools/blender/make_people.py가 만든 people.glb)
function usePeople(P) {
  for (const w of swaps.who) {
    const H = P[`head_${"abc"[w.seedN % 3]}`];
    if (H?.skin) {
      for (const kid of [...w.head.children]) if (kid !== w.extras) w.head.remove(kid);
      const mats = { skin: w.sk, cap: cloth(w.cap, 3), mask: keep("maskPlain", () => mat(C.mask, { roughness: 0.95 })), detail: keep("detail", () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, envMapIntensity: 0.5 })), lids: w.sk };
      for (const [name, geo] of Object.entries(H)) {
        if (!mats[name]) continue;
        const m = mesh(geo, mats[name]); m.userData.live = true;
        if (name === "detail" || name === "lids") m.castShadow = false;
        if (name === "lids") { m.visible = false; w.lids = m; }
        w.head.add(m);
      }
      w.extras.scale.set(1.02, 1, 1.1); w.extras.position.set(0, 0.006, 0.002);
      const L = w.extras.userData.lamp; // 헤드램프 띠를 새 모자 둘레에 붙인다
      if (L) { L.scale.set(0.8, 1, 0.9); L.position.set(0, 0.012, -0.004); }
      const D = H.detail; // 눈동자를 짙게 (흰자와 하이라이트는 그대로)
      if (D && !D.userData.tuned) { D.userData.tuned = true; const c = D.attributes.color; for (let i = 0; i < c.count; i += 1) { const l = c.getX(i) + c.getY(i) + c.getZ(i); if (l < 1.2) c.setXYZ(i, c.getX(i) * 0.3, c.getY(i) * 0.22, c.getZ(i) * 0.16); } c.needsUpdate = true; }
    }
    const B = P[w.sterile ? "gown" : "scrub"];
    if (B?.cloth) { w.body.geometry = B.cloth; for (const m of w.fallback) m.removeFromParent(); w.fallback = []; }
    for (const a of w.arms) {
      const lo = w.sterile ? P.sleeve_lower?.cloth : P.forearm?.skin;
      if (P.sleeve_upper?.cloth && lo) { a.upper.geometry = (P.sleeve_upper.slim ??= P.sleeve_upper.cloth.clone().scale(0.86, 1, 0.86)); a.lower.geometry = w.sterile ? (P.sleeve_lower.slim ??= lo.clone().scale(0.9, 1, 0.9)) : lo; a.elbow.visible = false; a.tuck = 0.16; const rz = a.hand.rotation.z; a.set(a.to.clone()); a.hand.rotation.z = rz; }
    }
  }
  if (P.hand_lo?.glove) swapHand(P.hand_lo.glove);
}
// 눈 깜빡임 (사람마다 박자가 다르다)
export function livePeople(time) {
  for (const w of swaps.who) if (w.lids) { const T = 3.3 + (w.seedN % 4) * 0.8; w.lids.visible = (time + w.seedN * 1.37) % T < 0.14; }
}
export function useModels({ gown, hand, people }) {
  if (people) { usePeople(people); return; }
  if (gown) for (const m of swaps.gown) { m.geometry.dispose(); m.geometry = gown; }
  if (hand) for (const { g, m, side } of swaps.hand) {
    g.clear();
    const h = mesh(hand, m, 0, 0, -0.035); h.scale.set(side > 0 ? -1.05 : 1.05, 1.05, 1.05);
    g.add(h);
  }
}

export function person({ gown = C.gown, cap = C.cap, sterile = true, glasses = false, lamp = false, skin = C.skin, seedN = 1 } = {}) {
  const g = new THREE.Group();
  const fabric = cloth(gown, 4);
  const sk = skinMat(skin);
  const hem = sterile ? 0.3 : 0.8;
  // 몸통: 어깨에서 밑단까지 한 장의 천. 밑단 쪽에 세로 주름을 넣는다
  const prof = [[0.2, hem], [0.215, hem + 0.02], [0.21, 0.82], [0.185, 1.0], [0.19, 1.22], [0.2, 1.34], [0.175, 1.42], [0.085, 1.47], [0.06, 1.5]];
  const body = mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 40), fabric);
  const pos = body.geometry.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const low = smooth(1.05, hem, y);
    const k = 1 + low * (0.16 + 0.045 * Math.sin(a * 8 + seedN * 2) + 0.03 * Math.sin(a * 13 + seedN)) + 0.012 * Math.sin(a * 5 + y * 14 + seedN);
    pos.setXYZ(i, x * k, y, z * k * (0.7 + low * 0.08));
  }
  body.geometry.computeVertexNormals();
  g.add(body);
  if (sterile) swaps.gown.push(body);
  const collar = mesh(new THREE.TorusGeometry(0.066, 0.012, 8, 24), cloth(sterile ? 0xdfe9e6 : gown, 2), 0, 1.485, 0); collar.rotation.x = Math.PI / 2; g.add(collar);
  if (sterile) { // 허리끈
    const belt = mesh(new THREE.TorusGeometry(0.19, 0.012, 6, 32), fabric, 0, 1.02, 0); belt.rotation.x = Math.PI / 2; belt.scale.y = 0.74; g.add(belt);
  } else {
    g.add(rbox(0.07, 0.085, 0.01, mat(0xf4f6f2, { roughness: 0.6 }), 0.006, -0.09, 1.27, 0.136)); // 이름표
  }
  const pants = cloth(sterile ? 0x2f6f83 : gown, 3);
  for (const x of [-0.09, 0.09]) {
    g.add(mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.8, 14), pants, x, 0.46, 0));
    g.add(rbox(0.1, 0.07, 0.25, cloth(0x7fb4d6, 2), 0.03, x, 0.035, 0.045)); // 덧신
  }
  g.add(cyl(0.048, 0.1, sk, 0, 1.5, 0));

  // 머리: 수술모, 마스크, 눈
  const head = new THREE.Group();
  head.position.set(0, 1.63, 0);
  const face = ball(0.108, sk); face.scale.set(0.9, 1.13, 0.98);
  const hat = mesh(new THREE.SphereGeometry(0.124, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), cloth(cap, 3), 0, 0.03, -0.012);
  const hp = hat.geometry.attributes.position;
  for (let i = 0; i < hp.count; i += 1) { // 부풀고 구겨진 모자
    const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
    const k = 1 + 0.035 * Math.sin(x * 60 + seedN) * Math.cos(z * 52 + y * 40) + (z < 0 ? 0.1 * smooth(0.12, 0, y) : 0);
    hp.setXYZ(i, x * k, y * 1.08 * k, z * k);
  }
  hat.geometry.computeVertexNormals();
  const bandEdge = mesh(new THREE.TorusGeometry(0.114, 0.006, 6, 28), cloth(cap, 2), 0, 0.03, -0.012); bandEdge.rotation.x = Math.PI / 2 - 0.12;
  const maskM = keep("mask", () => { const pleat = textures().pleat.clone(); pleat.repeat.set(1, 2); pleat.needsUpdate = true; return mat(C.mask, { roughness: 0.95, side: THREE.DoubleSide, normalMap: pleat, normalScale: new THREE.Vector2(0.7, 0.7) }); });
  const cover = mesh(new THREE.SphereGeometry(0.113, 24, 14, Math.PI * 0.16, Math.PI * 0.68, Math.PI * 0.5, Math.PI * 0.4), maskM, 0, 0.0, 0.008);
  cover.scale.set(0.93, 1.1, 1.12);
  const wire = rbox(0.07, 0.008, 0.012, maskM, 0.003, 0, 0.004, 0.118);
  head.add(face, hat, bandEdge, cover, wire);
  for (const s of [-1, 1]) {
    const ear = ball(0.02, sk, s * 0.098, 0, -0.005); ear.scale.set(0.45, 1, 0.75);
    const loop = mesh(new THREE.TorusGeometry(0.03, 0.0018, 5, 16, Math.PI * 1.2), plastic(0xf1ece6, 0.35), s * 0.1, -0.012, 0.012); loop.rotation.set(0, s * 1.35, 1.3);
    // 눈: 어두운 눈동자와 눈꺼풀, 눈썹. 흰자는 작게
    const x = s * 0.037;
    const white = ball(0.012, plastic(0xf1ece6, 0.35), x, 0.03, 0.089); white.scale.set(1.15, 0.5, 0.5);
    const iris = ball(0.0072, plastic(0x2a1c14, 0.4), x, 0.0295, 0.0945); iris.scale.z = 0.5;
    const lid = ball(0.0135, sk, x, 0.0395, 0.0885); lid.scale.set(1.3, 0.42, 0.52);
    const brow = rbox(0.034, 0.0055, 0.008, plastic(0x2a1c14, 0.4), 0.002, x, 0.052, 0.094); brow.rotation.z = s * -0.1;
    head.add(ear, loop, white, iris, brow);
  }
  const extras = new THREE.Group(); extras.userData.live = true; // 보안경, 헤드라이트 (머리 모델을 바꿔도 남는다)
  const head_add = (...o) => extras.add(...o);
  if (glasses) {
    const lens = new THREE.MeshPhysicalMaterial({ color: 0xd8f0ff, roughness: 0.05, transparent: true, opacity: 0.22, side: THREE.DoubleSide, envMapIntensity: 2.5 });
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.05, 28, 1, true, -0.95, 1.9), lens); visor.position.set(0, 0.03, 0.002);
    head_add(visor);
  }
  if (lamp) {
    const band = mesh(new THREE.TorusGeometry(0.12, 0.007, 6, 28), plastic(0x20262a, 0.4), 0, 0.075, -0.01); band.rotation.x = Math.PI / 2 - 0.1;
    const unit = cyl(0.016, 0.03, plastic(0x20262a, 0.4), 0, 0.085, 0.118); unit.rotation.x = Math.PI / 2;
    const led = cyl(0.012, 0.004, glow(0xfff6dc, 2.4), 0, 0.085, 0.135); led.rotation.x = Math.PI / 2;
    const lampG = group(band, unit, led); lampG.userData.live = true; extras.userData.lamp = lampG;
    head_add(lampG);
  }
  head.add(extras); bake(head); bake(extras); head.userData.live = true;
  g.add(head);
  g.userData.head = head;
  body.userData.live = true;

  g.userData.arms = [-1, 1].map((side) => {
    const upper = mesh(new THREE.CylinderGeometry(0.05, 0.062, 1, 14), fabric);
    const lower = mesh(new THREE.CylinderGeometry(0.034, 0.05, 1, 14), sterile ? fabric : sk);
    const elbow = ball(0.055, sterile ? fabric : sk);
    const shoulderBall = ball(0.066, fabric, side * 0.2, 1.375, 0);
    const hand = makeHand(sterile ? latex() : sk, side);
    swaps.hand.push({ g: hand, m: sterile ? latex() : sk, side });
    if (sterile) { const cuff = cyl(0.03, 0.05, latex(), 0, 0, -0.012); cuff.rotation.x = Math.PI / 2; hand.add(cuff); }
    for (const part of [upper, lower, elbow, hand]) part.userData.live = true;
    g.add(upper, lower, elbow, shoulderBall, hand);
    const shoulder = V(side * 0.2, 1.37, 0);
    const arm = { side, hand, upper, lower, elbow, shoulder, to: V(0, 0, 0), mid: V(0, 0, 0), tuck: 0, tight: 0, raise: 0 }, top = V(0, 0, 0);
    // 손 위치(사람 기준)를 주면 팔꿈치를 바깥 아래로 굽혀 잇는다
    arm.set = (p) => {
      arm.to.copy(p);
      // tight(0~1): 옆 사람과 팔이 닿으면 팔꿈치를 몸 쪽 아래로 붙인다
      const t = arm.tight, mid = shoulder.clone().lerp(p, 0.5).add(V(side * 0.09 * (1 - t), -0.11 - 0.07 * t, -0.03));
      if (side * mid.x > 0.27 && t) mid.x = side * (0.27 + (side * mid.x - 0.27) * (1 - t));
      if (side * mid.x < 0.27) mid.x = side * 0.27;
      mid.y += arm.raise; // 아래팔이 수술포에 닿으면 팔꿈치를 든다 // 팔꿈치가 자기 몸통 안으로 들어가지 않게
      if (mid.z < 0.02) mid.z = 0.02;
      // 소매 윗부분은 가운 어깨 안으로 넣는다 (tuck)
      setRod(upper, mid, arm.tuck ? top.copy(shoulder).lerp(mid, arm.tuck) : shoulder); setRod(lower, mid, p); elbow.position.copy(mid); arm.mid.copy(mid);
      hand.position.copy(p);
      hand.rotation.set(0, Math.atan2(p.x - mid.x, p.z - mid.z), 0);
    };
    arm.set(V(side * 0.21, 0.98, 0.2));
    return arm;
  });
  const before = new Set(g.children), shoeMat = cloth(0x7fb4d6, 2);
  bake(g);
  swaps.who.push({ g, head, extras, body, sk, cap, sterile, seedN, arms: g.userData.arms, fallback: g.children.filter((c) => !before.has(c) && c.material !== shoeMat) });
  return g;
}

/* ---------- 방 소품 ---------- */

const wheelBase = (r = 0.26) => {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    g.add(rod(0.014, V(0, 0.07, 0), V(Math.cos(a) * r, 0.05, Math.sin(a) * r), metal(0.35)), ball(0.028, plastic(0x23282b, 0.5), Math.cos(a) * r, 0.028, Math.sin(a) * r));
  }
  return g;
};
export function ivPole() {
  const g = group(wheelBase(), cyl(0.012, 1.95, metal(), 0, 1.02, 0), rod(0.006, V(-0.14, 1.98, 0), V(0.14, 1.98, 0), metal()));
  const fluid = new THREE.MeshPhysicalMaterial({ color: 0xe8f4fb, roughness: 0.15, transparent: true, opacity: 0.55 });
  for (const x of [-0.12, 0.12]) {
    const bag = rbox(0.11, 0.2, 0.035, fluid, 0.02, x, 1.84, 0); bag.castShadow = false;
    g.add(bag, rbox(0.07, 0.05, 0.037, plastic(0xf5f7f4), 0.004, x, 1.86, 0), cyl(0.009, 0.05, fluid, x, 1.7, 0));
  }
  g.add(tube([V(-0.12, 1.68, 0), V(-0.1, 1.3, 0.04), V(0.05, 1.05, 0.1), V(0.3, 1.0, 0.2)], 0.003, fluid, 24));
  g.add(rbox(0.12, 0.17, 0.09, plastic(0xe9edea), 0.012, 0.0, 1.25, 0.05), rbox(0.08, 0.05, 0.004, glow(0x7fe3a0, 0.8), 0.004, 0, 1.28, 0.096));
  return g;
}
export function anesthesiaMachine(screenMat) {
  const body = plastic(0xdde4e1, 0.5), dark = plastic(0x2a3235, 0.5);
  const g = group(
    rbox(0.62, 0.78, 0.56, body, 0.03, 0, 0.5, 0), rbox(0.66, 0.05, 0.6, dark, 0.02, 0, 0.92, 0), rbox(0.6, 0.5, 0.14, body, 0.02, 0, 1.2, -0.2),
    rbox(0.42, 0.3, 0.04, dark, 0.012, -0.06, 1.62, -0.12), rbox(0.56, 0.02, 0.3, metal(0.4), 0.006, 0, 1.47, -0.14),
  );
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.26), screenMat); scr.position.set(-0.06, 1.62, -0.098); g.add(scr);
  for (let i = 0; i < 3; i += 1) g.add(rbox(0.17, 0.16, 0.012, plastic(0xc3ccc8, 0.5), 0.008, -0.19 + i * 0.19, 0.2, 0.284), rbox(0.08, 0.012, 0.02, metal(0.4), 0.004, -0.19 + i * 0.19, 0.25, 0.295));
  for (let i = 0; i < 2; i += 1) { // 기화기
    g.add(cyl(0.05, 0.14, plastic([0x7a4fa3, 0xd9a43a][i], 0.4), -0.16 + i * 0.13, 1.16, -0.09), cyl(0.036, 0.03, dark, -0.16 + i * 0.13, 1.245, -0.09));
  }
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xdff2f4, roughness: 0.08, transparent: true, opacity: 0.3 });
  const bell = cyl(0.062, 0.17, glass, 0.18, 1.09, -0.02); bell.castShadow = false;
  const bellows = cyl(0.045, 0.08, plastic(0x22282a, 0.6), 0.18, 1.04, -0.02); g.userData.bellows = bellows;
  g.add(bell, bellows);
  const hose = plastic(0xbfd6de, 0.5);
  g.add(tube([V(0.2, 0.98, 0.26), V(0.34, 0.86, 0.5), V(0.62, 0.95, 0.56), V(0.88, 1.08, 0.42)], 0.012, hose), tube([V(0.12, 0.98, 0.26), V(0.26, 0.8, 0.52), V(0.6, 0.9, 0.62), V(0.88, 1.06, 0.45)], 0.012, hose));
  for (const [x, z] of [[-0.28, -0.24], [0.28, -0.24], [-0.28, 0.24], [0.28, 0.24]]) g.add(ball(0.04, dark, x, 0.04, z));
  for (let i = 0; i < 2; i += 1) g.add(cyl(0.05, 0.5, plastic([0x2e7d4f, 0x2f5f9b][i], 0.4), -0.2 + i * 0.4, 0.45, -0.33));
  return g;
}
export function esuCart() {
  const body = plastic(0xe6ebe8, 0.45), dark = plastic(0x2a3235, 0.5);
  const g = group(rbox(0.46, 0.03, 0.42, body, 0.01, 0, 0.82, 0), rbox(0.46, 0.03, 0.42, body, 0.01, 0, 0.3, 0), rbox(0.4, 0.17, 0.36, body, 0.015, 0, 0.925, 0), rbox(0.38, 0.13, 0.01, dark, 0.006, 0, 0.93, 0.182));
  for (const [x, z] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]]) g.add(cyl(0.012, 0.8, metal(0.35), x, 0.42, z), ball(0.03, dark, x, 0.03, z));
  g.add(rbox(0.07, 0.04, 0.004, glow(0x3d8fe0, 1.1), 0.004, -0.11, 0.95, 0.189), rbox(0.07, 0.04, 0.004, glow(0xe7c33c, 1.1), 0.004, 0.0, 0.95, 0.189));
  for (let i = 0; i < 3; i += 1) { const k = cyl(0.014, 0.012, plastic(0xcfd6d2, 0.3), 0.08 + i * 0.045, 0.905, 0.19); k.rotation.x = Math.PI / 2; g.add(k); }
  g.add(tube([V(0.14, 0.9, 0.19), V(0.2, 0.6, 0.32), V(0.1, 0.45, 0.5), V(-0.2, 0.7, 0.75)], 0.004, plastic(0x2c6fb0)));
  g.add(rbox(0.3, 0.1, 0.24, plastic(0x3a4548, 0.5), 0.015, 0, 0.365, 0)); // 발판 보관
  return g;
}
export function suctionStand() {
  const g = group(wheelBase(0.22), cyl(0.012, 1.0, metal(), 0, 0.55, 0), rbox(0.34, 0.03, 0.06, metal(0.4), 0.01, 0, 0.98, 0));
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xe8f6f8, roughness: 0.1, transparent: true, opacity: 0.32 });
  for (const s of [-1, 1]) {
    const can = cyl(0.075, 0.26, glass, s * 0.1, 0.84, 0.03); can.castShadow = false;
    g.add(can, cyl(0.078, 0.02, plastic(0x2f66a8, 0.4), s * 0.1, 0.975, 0.03), cyl(0.07, s > 0 ? 0.07 : 0.03, mat(0x7a1c22, { roughness: 0.2 }), s * 0.1, s > 0 ? 0.75 : 0.73, 0.03));
  }
  g.add(tube([V(0.1, 0.99, 0.03), V(0.2, 1.1, 0.2), V(0.5, 0.7, 0.4), V(0.9, 0.98, 0.3)], 0.006, new THREE.MeshPhysicalMaterial({ color: 0xf0f4f2, roughness: 0.2, transparent: true, opacity: 0.6 })));
  return g;
}
export function stool() {
  return group(wheelBase(0.2), cyl(0.016, 0.42, metal(), 0, 0.27, 0), mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 28), plastic(0x23292c, 0.55), 0, 0.5, 0));
}
export function kickBucket() {
  const b = mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.26, 28, 1, true), mat(C.metal, { metalness: 1, roughness: 0.25, side: THREE.DoubleSide }), 0, 0.25, 0);
  const liner = mesh(new THREE.CylinderGeometry(0.146, 0.118, 0.25, 28, 1, true), mat(0xc0392b, { roughness: 0.5, side: THREE.DoubleSide }), 0, 0.26, 0);
  return group(wheelBase(0.15), b, liner, cyl(0.12, 0.01, metal(0.3), 0, 0.12, 0));
}
// 벽 시계. 실제 시각을 가리킨다
export function wallClock() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 128;
  const ctx = cv.getContext("2d");
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
    const d = new Date();
    ctx.fillStyle = "#f4f6f2"; ctx.beginPath(); ctx.arc(64, 64, 62, 0, 7); ctx.fill();
    ctx.strokeStyle = "#20292b"; ctx.lineCap = "round";
    for (let i = 0; i < 12; i += 1) { const a = (i / 12) * Math.PI * 2; ctx.lineWidth = i % 3 ? 2 : 5; ctx.beginPath(); ctx.moveTo(64 + Math.sin(a) * 50, 64 - Math.cos(a) * 50); ctx.lineTo(64 + Math.sin(a) * 57, 64 - Math.cos(a) * 57); ctx.stroke(); }
    const hand = (a, l, w, c) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(64 + Math.sin(a) * l, 64 - Math.cos(a) * l); ctx.stroke(); };
    hand(((d.getHours() % 12) + d.getMinutes() / 60) / 12 * Math.PI * 2, 30, 6, "#20292b");
    hand((d.getMinutes() / 60) * Math.PI * 2, 46, 4, "#20292b");
    hand((d.getSeconds() / 60) * Math.PI * 2, 50, 1.5, "#c8322d");
    tex.needsUpdate = true;
  };
  draw();
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.17, 40), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })); face.position.z = 0.022;
  const rim = mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.04, 40), plastic(0x2a3235, 0.4)); rim.rotation.x = Math.PI / 2;
  const g = group(rim, face); g.userData.draw = draw;
  return g;
}
