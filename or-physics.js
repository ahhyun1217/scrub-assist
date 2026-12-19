// 떨어지는 물건의 물리. Rust로 만든 Rapier 엔진(WASM)을 브라우저에서 돌린다 (vendor/rapier, Apache-2.0).
// 불러오지 못하면 null이고, 장면은 미리 정한 움직임으로 떨어뜨린다.

const STEP = 1 / 120;

export async function makePhysics({ boxes = [], onHit = () => {} } = {}) {
  let R;
  try { R = (await import("./vendor/rapier/rapier.js")).default; await R.init(); } catch { return null; }
  const world = new R.World({ x: 0, y: -9.81, z: 0 }); world.timestep = STEP;
  const events = new R.EventQueue(true);
  world.createCollider(R.ColliderDesc.cuboid(8, 0.1, 8).setTranslation(0, -0.1, 0).setFriction(0.7).setRestitution(0.35));
  // 수술대, 기구대처럼 부딪힐 수 있는 큰 물건
  for (const b of boxes) world.createCollider(R.ColliderDesc.cuboid(b.size[0] / 2, b.size[1] / 2, b.size[2] / 2).setTranslation(...b.at).setRotation({ x: 0, y: Math.sin((b.turn ?? 0) / 2), z: 0, w: Math.cos((b.turn ?? 0) / 2) }).setFriction(0.5).setRestitution(0.2));
  let left = 0;
  const live = new Map(); // three 물체 → 강체

  // obj를 from에서 to 근처로 떨어뜨린다. size, mid: 물체 상자의 크기와 중심
  function drop(obj, { from, to, size, mid = [0, 0, 0], spin = [3, 2, 5], bounce = 0.4 }) {
    remove(obj);
    const g = 9.81, t = Math.sqrt((2 * Math.max(0.05, from[1] - to[1])) / g), slide = 0.8; // 바닥에서 조금 미끄러지는 만큼 덜 던진다
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...from)
      .setLinvel(((to[0] - from[0]) * slide) / t, 0, ((to[2] - from[2]) * slide) / t).setAngvel({ x: spin[0], y: spin[1], z: spin[2] })
      .setCcdEnabled(true).setLinearDamping(0.15).setAngularDamping(0.5));
    const h = size.map((x) => Math.max(0.004, x / 2));
    world.createCollider(R.ColliderDesc.cuboid(...h).setTranslation(...mid).setDensity(3000).setFriction(0.6).setRestitution(bounce).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), body);
    live.set(obj, { body, hits: 0 });
  }
  function remove(obj) { const l = live.get(obj); if (l) { world.removeRigidBody(l.body); live.delete(obj); } }
  function update(dt) {
    if (!live.size) return;
    left = Math.min(0.1, left + dt);
    while (left >= STEP) {
      left -= STEP;
      const before = [...live].map(([obj, l]) => [obj, l, l.body.linvel()]);
      world.step(events);
      events.drainCollisionEvents((a, b, on) => {
        if (!on) return;
        for (const [obj, l, v] of before) {
          const id = l.body.collider(0).handle;
          if ((a === id || b === id) && Math.hypot(v.x, v.y, v.z) > 0.35) { l.hits += 1; if (l.hits <= 5) onHit(obj, Math.min(1, Math.hypot(v.x, v.y, v.z) / 4)); }
        }
      });
    }
    for (const [obj, { body }] of live) {
      const p = body.translation(), q = body.rotation();
      obj.position.set(p.x, p.y, p.z); obj.quaternion.set(q.x, q.y, q.z, q.w);
    }
  }
  return { drop, remove, update, get busy() { return [...live.values()].some((l) => !l.body.isSleeping()); } };
}
