// 수술 중 추가 수술 이벤트를 판에 끼워 넣고 판정한다. 정답은 emergencies.json이 정한다.
import { dealSituations, eventSlot, openingFirst, shuffle } from "./situations.js";

const dealEvent = (ev, rng) => ({
  ...ev,
  cue: ev.cues[Math.floor(rng() * ev.cues.length)],
  steps: ev.steps.map((s) => ({ ...s, ...(s.options ? { options: shuffle(s.options, rng) } : { items: shuffle(s.items, rng) }) })),
});

// 눈치 상황 사이에 추가 수술 이벤트 하나를 끼운다. 맨 처음과 맨 끝에는 나오지 않는다.
// first: 시연용 고정 순서. 상황과 이벤트 id를 섞어 쓸 수 있다
export function dealRun(sit, em, { surgeryId, count, first = [], rng = Math.random }) {
  const pool = em.events.filter((e) => e.surgery === surgeryId);
  const isEvent = (id) => pool.some((e) => e.id === id);
  const fixedEvents = first.filter(isEvent).length;
  const own = fixedEvents || !pool.length || first.length >= count ? 0 : 1;
  const situations = dealSituations(sit, { surgeryId, count: count - fixedEvents - own, first: first.filter((id) => !isEvent(id)), rng });
  if (fixedEvents) {
    const rest = [...situations];
    const head = first.map((id) => (isEvent(id) ? dealEvent(pool.find((e) => e.id === id), rng) : rest.shift()));
    return openingFirst([...head, ...rest].slice(0, count));
  }
  if (!own) return situations;
  const at = eventSlot(situations, Math.max(1, first.length), rng);
  return [...situations.slice(0, at), dealEvent(pool[Math.floor(rng() * pool.length)], rng), ...situations.slice(at)];
}

export function judgeChoice(step, id) {
  const picked = step.options.find((x) => x.id === id);
  return picked ? { result: picked.result, why: picked.why, harm: picked.harm, best: step.options.find((x) => x.result === "correct") } : null;
}

export function judgeKit(step, ids) {
  const picked = ids.map((id) => step.items.find((x) => x.id === id));
  if (picked.some((x) => !x)) return null;
  const missing = step.items.filter((x) => x.result === "need" && !ids.includes(x.id));
  const unneeded = picked.filter((x) => x.result === "no");
  return { result: missing.length || unneeded.length ? "wrong" : "correct", missing, unneeded };
}

// 에이전트가 짠 계획을 저장된 상황에 입힌다. 정답과 선택지는 저장된 것을 그대로 쓴다
export function runFromPlan(sit, em, { surgeryId, plan, rng = Math.random }) {
  const bases = [...sit.situations.filter((s) => s.surgeries.includes(surgeryId)), ...em.events.filter((e) => e.surgery === surgeryId)];
  const run = (plan?.items ?? []).map((x) => {
    const base = bases.find((b) => b.id === x.id);
    if (!base) return null;
    const item = base.steps ? dealEvent(base, rng) : { ...base, cue: base.cues[Math.floor(rng() * base.cues.length)], options: shuffle(base.options, rng) };
    return { ...item, scene: x.scene ?? base.scene, cue: x.cue ?? item.cue, ai: Boolean(x.scene || x.cue) };
  });
  return run.length && run.every(Boolean) ? run : null;
}
