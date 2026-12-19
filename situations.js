// 눈치 상황을 무작위로 나눠 주고 판정한다. 정답은 situations.json이 정하며 LLM이 바꾸지 못한다.

export function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 절개 전에만 있을 수 있는 상황은 맨 앞으로 옮긴다
export const openingFirst = (list, isOpening = (x) => x.opening) => [...list.filter(isOpening), ...list.filter((x) => !isOpening(x))];

// 닫을 때 생기는 상황은 맨 뒤로 옮긴다
export const closingLast = (list, closing = (x) => x.closing) => [...list].sort((a, b) => (closing(a) ?? 0) - (closing(b) ?? 0));
// 추가 수술이 끼어들 자리: 맨 처음과 맨 끝이 아니고, 닫기 시작하기 전
export function eventSlot(list, from, rng, closing = (x) => x.closing) {
  const open = list.filter((x) => !closing(x)).length;
  const last = Math.max(from, Math.min(list.length - 1, open));
  return Math.min(list.length, from + Math.floor(rng() * (last - from + 1)));
}

// first: 시연처럼 꼭 먼저 나와야 하는 상황의 id 목록
export function dealSituations(data, { surgeryId, count, first = [], rng = Math.random }) {
  if (!data.surgeries.some((s) => s.id === surgeryId)) throw new Error(`unknown surgery: ${surgeryId}`);
  const pool = data.situations.filter((s) => s.surgeries.includes(surgeryId));
  const fixed = first.map((id) => {
    const s = pool.find((x) => x.id === id);
    if (!s) throw new Error(`situation not in ${surgeryId}: ${id}`);
    return s;
  });
  const rest = shuffle(pool.filter((s) => !first.includes(s.id) && !(first.length && s.opening)), rng);
  return openingFirst([...fixed, ...closingLast(rest.slice(0, Math.max(0, count - fixed.length)))].slice(0, count)).map((s) => ({
    ...s,
    cue: s.cues[Math.floor(rng() * s.cues.length)],
    options: shuffle(s.options, rng),
  }));
}

export function judgeSituation(data, situationId, optionId) {
  const s = data.situations.find((x) => x.id === situationId);
  const picked = s?.options.find((x) => x.id === optionId);
  if (!picked) return null;
  return { result: picked.result, why: picked.why, harm: picked.harm, best: s.options.find((x) => x.result === "correct") };
}

// 결과 화면의 "하나만 기억하세요". 환자에게 더 위험한 것, 추가 수술, 그 밖의 틀린 것, 병원마다 다른 것 순서
export function keepOne(data, log) {
  const rank = (l) => {
    const s = data.situations.find((x) => x.id === l.id);
    return l.result === "varies" ? 3 : s?.critical ? 0 : s ? 2 : 1;
  };
  return log.filter((l) => l.result !== "correct").sort((a, b) => rank(a) - rank(b))[0] ?? null;
}
