// 1인칭 수술실 연습의 화면과 흐름. 정답은 situations.json이 정하고, 3D 장면은 or-scene.js가 그린다.
import { judgeSituation, keepOne } from "./situations.js";
import { makeSound } from "./or-sound.js";
import { dealRun, runFromPlan, judgeChoice, judgeKit } from "./emergencies.js";

const $ = (id) => document.getElementById(id);
const ui = $("ui"), ring = $("ring"), arrow = $("arrow");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const ROUND = 6;
const LEVELS = [
  { id: "guide", name: "같이 하기", text: "볼 곳을 표시하고 힌트도 보여 줍니다. 처음이라면 여기부터." },
  { id: "look", name: "볼 곳만", text: "어디를 봐야 하는지만 알려 줍니다." },
  { id: "solo", name: "혼자 하기", text: "아무 표시가 없습니다. 스스로 알아차려 보세요." },
];
const ABOUT = {
  lap_chole: "배에 작은 구멍을 내고 카메라 화면을 보며 하는 수술",
  fx_fixation: "부러진 뼈를 금속판과 나사로 고정하는 수술",
  open_abdomen: "배를 열고 직접 보면서 하는 수술",
};
const RESULT = { correct: ["잘했습니다", "ok"], wrong: ["다시 생각해 봅시다", "wrong"], varies: ["병원마다 다릅니다", "varies"] };

const S = { surgery: null, level: null, deal: [], i: 0, marked: false, hinted: false, picked: null, log: [], sound: true, screen: "home",
  ev: null, plan: null, story: null, aiRun: false, missed: [], recent: [] };
let data = null; // 눈치 상황
let em = null; // 추가 수술 이벤트
let sources = {}, targetNames = {};
let or = null;
const cur = () => S.deal[S.i];

/* ---------- 말소리. 한국어 목소리가 있을 때만 ---------- */

const synth = window.speechSynthesis;
const koVoice = () => synth?.getVoices().find((v) => v.lang.startsWith("ko") && v.localService);
function parseCue(cue) {
  const m = cue.match(/^([^(:]{1,8}): (.+)$/);
  return m ? { who: m[1], line: m[2] } : { who: null, line: cue.replace(/^\(|\)$/g, "") };
}
// AI 목소리를 먼저 쓰고, 안 되면 브라우저 목소리로 읽는다. 선배 말은 귀에서, 나머지는 그 사람 쪽에서 들린다
const sound = makeSound();
const SPOT = { 집도의: "surgeon_hand", 마취과: "monitor" };
const speakers = ["집도의", "전공의", "마취과", "순회", "선배", "직원", "외과 의사", "정형외과 의사"];
async function speak(cue, ear = false) {
  synth?.cancel(); sound.stop();
  const { who, line } = parseCue(cue);
  if (!S.sound || !who || !speakers.includes(who)) return;
  let pan = 0;
  if (!ear && SPOT[who] && or) { const p = or.project(SPOT[who]); pan = (p.x / innerWidth - 0.5) * 1.6; }
  else if (!ear && who !== "집도의") pan = 0.5;
  if (await sound.say(who, line, { pan, ear })) return;
  const voice = koVoice();
  if (!voice || !S.sound) return;
  const u = new SpeechSynthesisUtterance(line);
  u.voice = voice; u.lang = "ko-KR"; u.rate = 1.08;
  synth.speak(u);
}
// 다음 상황의 목소리를 미리 만들어 기다리지 않게 한다
function readyVoice(s) {
  for (const t of [s?.cue, ...(s?.steps ?? []).map((x) => x.prompt)]) {
    const { who, line } = t ? parseCue(t) : {};
    if (who && speakers.includes(who)) sound.ready(who, line);
  }
}
const FX_AT = { tourniquet_alarm: "alert", lights_out: "soft", glove_tear: "soft" };
function soundButton() {
  $("sound").hidden = S.screen !== "play";
  $("sound").textContent = S.sound ? "소리 끄기" : "소리 켜기";
}
$("sound").onclick = () => { S.sound = !S.sound; sound.set(S.sound); if (!S.sound) synth?.cancel(); soundButton(); };

/* ---------- 시작: 수술 → 안내 정도 → 시작할까요 ---------- */

function sheet(html) {
  ui.innerHTML = `<section class="sheet"><div class="in">${html}</div></section>`;
  ui.querySelector("[data-focus]")?.focus({ preventScroll: true });
}
function card(act, id, title, text, i, on) {
  return `<button type="button" class="card ${on ? "on" : ""}" style="--i:${i}" data-act="${act}" data-id="${esc(id)}"><strong>${esc(title)}</strong><span>${esc(text)}</span></button>`;
}
function renderHome() {
  sheet(`<h1>수술실 1인칭 시뮬레이션</h1>
    <p class="lead">무엇을 할까요?</p>
    <div class="cards"><button type="button" class="card" data-act="to" data-id="surgery" data-focus><strong>연습하기</strong><span>상황마다 선택지와 안내를 보며 배웁니다</span></button>
    <a class="card" href="live.html"><strong>실제 수술 상황 시험</strong><span>선택지 없이 집도의의 말을 듣고 직접 움직입니다</span></a></div>
    <p class="fine">${esc(data.meta.disclaimer)}</p>`);
}
function renderSurgery() {
  sheet(`<h1>오늘은 당신이 스크럽 간호사입니다</h1>
    <p class="lead">어떤 수술에 들어갈까요?</p>
    <div class="cards">${data.surgeries.map((s, i) => card("surgery", s.id, s.name_ko, ABOUT[s.id] ?? "", i, s.id === S.surgery)).join("")}</div>
    <div class="row"><button type="button" class="btn ghost" data-act="to" data-id="home">뒤로</button></div>
    <p class="fine">${esc(data.meta.disclaimer)} 스마트안경 화면을 웹으로 재현한 것이며 실제 기기는 아닙니다.</p>`);
}
function renderLevel() {
  sheet(`<h1>안내를 얼마나 받을까요?</h1>
    <div class="cards">${LEVELS.map((l, i) => card("level", l.id, l.name, l.text, i, l.id === S.level)).join("")}</div>
    <div class="row"><button type="button" class="btn ghost" data-act="to" data-id="surgery">뒤로</button></div>`);
}
function renderReady() {
  const added = em.events.find((e) => e.surgery === S.surgery);
  sheet(`<h1>시작할까요?</h1>
    <p class="lead"><strong>${esc(surgeryName())}</strong>, <strong>${esc(LEVELS.find((l) => l.id === S.level).name)}</strong></p>
    <p class="lead" id="story">${storyHtml()}</p>
    <p class="lead">돌발 ${ROUND}개가 무작위로 옵니다. 화면을 끌어 둘러보고, 할 행동을 고르세요.</p>
    <div class="row"><button type="button" class="btn" data-act="start" data-focus>수술실로 들어가기</button>${added ? `<button type="button" class="btn ghost" data-act="eventOnly">돌발만 연습</button>` : ""}<button type="button" class="btn ghost" data-act="to" data-id="level">뒤로</button></div>`);
}
const surgeryName = () => data.surgeries.find((s) => s.id === S.surgery).name_ko;

/* ---------- 연습 ---------- */

// 주소에 ?first=suture_tail,em_leg 처럼 쓰면 시연용으로 순서를 고정한다 (대사는 그래도 매번 달라진다)
const pinnedIds = () => {
  const ok = [...data.situations.filter((s) => s.surgeries.includes(S.surgery)), ...em.events.filter((e) => e.surgery === S.surgery)].map((x) => x.id);
  return (new URLSearchParams(location.search).get("first") ?? "").split(",").filter((id) => ok.includes(id)).slice(0, ROUND);
};
// 수술을 고르는 순간 에이전트에게 다음 판을 짜 달라고 한다. 안내 정도를 고르는 동안 준비된다
function askPlan() {
  const surgery = S.surgery;
  S.story = null;
  const p = fetch("/api/direct", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ surgeryId: surgery, count: ROUND, fixed: pinnedIds(), missed: S.missed, recent: S.recent }),
  }).then((r) => r.json()).then((x) => x.plan ?? null).catch(() => null);
  const ask = S.plan = { surgery, p, done: false };
  p.then((plan) => {
    ask.done = true;
    if (S.plan !== ask) return;
    S.story = plan?.story ?? null;
    const el = $("story");
    if (el) el.innerHTML = storyHtml();
  });
}
const storyHtml = () => (S.story ? `<span class="tag ok">AI가 짠 오늘의 상황</span>${esc(S.story)}` : S.plan?.done ? `<span class="tag varies">저장된 상황</span>저장해 둔 상황을 무작위로 섞어 진행합니다.` : "AI가 오늘의 상황을 짜고 있습니다.");
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

// only: 놓친 상황 다시 하기나 돌발만 연습할 때의 id 목록
async function start(only) {
  let run = null;
  if (!only && S.plan?.surgery === S.surgery) {
    const btn = ui.querySelector("[data-act=start], [data-act=again]");
    if (!S.plan.done && btn) { btn.disabled = true; btn.textContent = "상황을 준비하는 중"; }
    S.plan.used = true;
    const plan = await Promise.race([S.plan.p, wait(10000).then(() => null)]); // 오래 걸리면 저장된 상황으로
    if (S.screen === "play") return;
    run = runFromPlan(data, em, { surgeryId: S.surgery, plan });
  }
  S.aiRun = Boolean(run);
  S.deal = run ?? dealRun(data, em, { surgeryId: S.surgery, count: only ? only.length : ROUND, first: only ?? pinnedIds() });
  S.i = 0; S.log = [];
  readyVoice(S.deal[0]);
  or?.setSurgery(S.surgery);
  begin();
}
function begin() {
  const s = cur();
  S.screen = "play"; S.picked = null; S.ev = null;
  S.marked = S.level !== "solo"; S.hinted = S.level === "guide";
  or?.home();
  if (s.steps) beginEvent(s);
  else or?.play(s.id, s.target);
  // 도구를 집는 상황: 내민 손을 잠깐 본 뒤 기구대로 눈길을 옮긴다
  if (toolMode()) setTimeout(() => { if (cur() === s && toolMode() && !or.hands.busy) or.lookAt("tray_view"); }, 1600);
  S.at = performance.now(); S.tries = 0; S.nudged = false;
  sound.enter(true, s.steps ? 96 : s.id === "patient_moves" ? 90 : 72);
  if (FX_AT[s.id]) setTimeout(() => { if (cur() === s) sound.play(FX_AT[s.id]); }, 350);
  speak(s.cue);
  readyVoice(S.deal[S.i + 1]);
  render();
}

/* ---------- 추가 수술 이벤트: 알아차리기 → 알리기 → 준비하기 → 세기 ---------- */

function beginEvent(s) {
  S.marked = false; S.hinted = false;
  // step -1은 이상한 곳을 찾는 중. 장면이 없으면 찾기를 건너뛴다
  const ev = S.ev = { step: or?.stage ? -1 : 0, t0: performance.now(), seconds: null, misses: 0, helped: false, kit: new Set(), done: [] };
  or?.clear();
  or?.stage?.(s.id, 1);
  // 안내를 받는 단계에서도 먼저 스스로 찾을 시간을 준다
  if (ev.step === -1 && S.level !== "solo") setTimeout(() => { if (S.ev === ev && ev.step === -1 && !S.marked) { S.marked = ev.helped = true; renderPlay(); } }, 7000);
}
function found() {
  const ev = S.ev;
  ev.seconds = Math.max(1, Math.round((performance.now() - ev.t0) / 1000));
  ev.step = 0; S.marked = true; S.hinted = S.level === "guide";
  or.lookAt(cur().target);
  render();
}
// 화면에서 누른 곳이 이상한 곳인지 본다
function inspect(x, y) {
  const ev = S.ev;
  if (S.screen !== "play" || !ev || ev.step !== -1) return;
  const p = or.project(cur().target);
  if (p.visible && Math.hypot(p.x - x, p.y - y) < Math.max(64, p.r * 1.25)) return found();
  ev.misses += 1;
  const el = ui.querySelector(".miss");
  if (el) el.textContent = "거기는 평소와 같습니다. 다른 곳도 둘러보세요.";
}
function eventPick(result) {
  S.picked = result;
  sound.play(result.result === "correct" ? "good" : "bad");
  S.ev.done.push({ title: cur().steps[S.ev.step].title, result: result.result });
  render();
}
// 장면이 추가 수술 연출을 지원하지 않으면 글로만 진행한다
function show(step, target) {
  if (!or?.stage) return;
  or.stage(cur().id, step);
  or.lookAt(target);
}
function eventNext() {
  const s = cur(), ev = S.ev;
  const was = s.steps[ev.step];
  S.picked = null; ev.step += 1; S.hinted = S.level === "guide";
  if (was.kind === "kit") show(2, "second_table");
  if (ev.step < s.steps.length) { speak(s.steps[ev.step].prompt ?? ""); return render(); }
  show(3, s.target === "monitor" ? "abdomen" : s.target);
  render();
}
function logEvent() {
  const s = cur(), ev = S.ev;
  const bad = ev.done.filter((d) => d.result !== "correct");
  S.log.push({ id: s.id, title: s.title, result: bad.length ? "wrong" : "correct", helped: ev.helped, seconds: ev.seconds, best: { label: s.steps[0].options.find((x) => x.result === "correct").label } });
}
function renderEvent(s) {
  const ev = S.ev, step = s.steps[ev.step];
  const top = `<p class="added">돌발: 추가 수술</p>`;
  if (ev.step === -1) {
    const { who, line } = parseCue(s.cue);
    ui.innerHTML = `<section class="hud" aria-live="polite">${top}
      <p class="cue ${who ? "" : "gesture"}">${who ? `<small>${esc(who)}</small>` : ""}${esc(line)}</p>
      <p class="scene"><strong>무언가 달라졌습니다. 둘러보고 이상한 곳을 눌러 보세요.</strong></p>
      <p class="hint miss" role="status"></p>
      <div class="row"><button type="button" class="btn ghost" data-act="center">가운데 보이는 곳 확인</button>${S.marked ? "" : `<button type="button" class="link" data-act="help">어디를 봐야 하나요?</button>`}</div>
    </section>`;
    return;
  }
  if (!step) {
    ui.innerHTML = `<section class="hud" role="status">${top}
      <p class="verdict ok">${esc(s.added)} 준비가 끝나 바로 시작했습니다</p>
      <p>${ev.seconds ? `이상한 곳을 ${ev.seconds}초 만에 찾았습니다.` : ""}</p>
      <div class="row"><button type="button" class="btn" data-act="next">${S.i + 1 < S.deal.length ? "다음 상황" : "결과 보기"}</button></div>
    </section>`;
    ui.querySelector("[data-act=next]").focus({ preventScroll: true });
    return;
  }
  // 첫 단계는 찾은 것을, 다음 단계부터는 들은 말을 크게 보여 준다
  const ask = top + (ev.step === 0 ? `<p class="cue">${esc(s.found)}</p><p class="scene">${esc(step.prompt)}</p>` : `<p class="cue">${esc(step.prompt)}</p>`);
  if (S.picked) {
    const r = S.picked;
    const names = (l) => l.map((x) => esc(x.label)).join(", ");
    const kit = step.kind === "kit";
    const ok = r.result === "correct";
    const lines = kit
      ? [r.missing.length && ["빠진 것", names(r.missing)], r.unneeded.length && ["필요 없는 것", names(r.unneeded)], ["왜 필요해졌나", esc(step.cause)]]
      : explain(r, step);
    const more = kit ? `<ul class="why">${step.items.map((x) => `<li><span class="tag ${{ need: "ok", extra: "varies", no: "wrong" }[x.result]}">${esc(em.meta.kit_results[x.result])}</span><strong>${esc(x.label)}</strong> ${esc(x.why)}</li>`).join("")}</ul>` : "";
    feedback({ title: kit ? (ok ? "다 챙겼습니다" : "준비물을 다시 맞춰 봅시다") : null, r, lines, more, x: step, act: "eventNext", label: "계속", top });
    return;
  }
  const hint = S.hinted ? `<p class="hint">힌트: ${esc(step.hint)}</p>` : "";
  const help = S.hinted ? "" : `<button type="button" class="link" data-act="help">힌트 보기</button>`;
  ui.innerHTML = step.kind === "kit"
    ? `<section class="hud">${ask}${hint}<p class="scene">준비할 것을 모두 고르세요.</p>
        <div class="kit">${step.items.map((x, i) => `<button type="button" class="opt" aria-pressed="${ev.kit.has(x.id)}" data-act="kit" data-id="${esc(x.id)}"><kbd>${i + 1}</kbd><span>${esc(x.label)}</span></button>`).join("")}</div>
        <div class="row"><button type="button" class="btn" data-act="kitDone" ${ev.kit.size ? "" : "disabled"}>준비 완료</button>${help}</div></section>`
    : `<section class="hud">${ask}${hint}
        <div class="opts">${step.options.map((x, i) => `<button type="button" class="opt" data-act="pick" data-id="${esc(x.id)}"><kbd>${i + 1}</kbd><span>${esc(x.label)}</span></button>`).join("")}</div>
        ${help ? `<div class="row">${help}</div>` : ""}</section>`;
}
function sourceHtml(x) {
  const srcs = x.src.map((id) => `<a href="${esc(sources[id].url)}" target="_blank" rel="noopener" title="${esc(sources[id].note)}">${esc(sources[id].title)}</a>`).join(", ");
  return `<p class="src"><span class="tag ${x.tier === "guide" ? "ok" : "varies"}">${x.tier === "guide" ? "공개 자료" : "현장 확인 필요"}</span>${srcs ? `출처: ${srcs}` : "공개 출처를 찾지 못했습니다."}${x.note ? `<br>${esc(x.note)}` : ""}<br>"왜 생기나"와 "그대로 두면"은 이해를 돕는 일반 설명이며 현장 확인이 필요합니다.</p>`;
}
// 고른 뒤에는 핵심 세 줄만: 무엇이 문제였나 / 왜 생기나 / 그대로 두면
const explain = (r, x) => [
  [r.result === "wrong" ? "무엇이 문제였나" : r.result === "correct" ? "왜 좋은가" : "알아 둘 것", esc(r.why)],
  ["왜 생기나", esc(x.cause)],
  r.result === "wrong" && ["그대로 두면", esc(r.harm)],
];
function feedback({ title, r, lines, more = "", x, act, label, top = "" }) {
  const [text, cls] = RESULT[r.result];
  ui.innerHTML = `<section class="hud" role="status">${top}
    <p class="verdict ${cls}">${esc(title ?? text)}</p>
    ${r.best && r.result !== "correct" ? `<p class="best">이렇게 해 보세요: <strong>${esc(r.best.label)}</strong></p>` : ""}
    <dl class="three">${lines.filter(Boolean).map(([k, v]) => `<div class="${k === "그대로 두면" ? "harm" : ""}"><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
    <div class="row"><button type="button" class="btn" data-act="${act}">${esc(label)}</button>
      <details class="more"><summary>자세히</summary>${more}${r.best && r.result !== "correct" ? `<p>${esc(r.best.why)}</p>` : ""}${sourceHtml(x)}</details></div>
  </section>`;
  ui.querySelector(`[data-act=${act}]`).focus({ preventScroll: true });
}

/* ---------- 눈치 상황 ---------- */

function renderPlay() {
  const s = cur();
  if (s.steps) return renderEvent(s);
  const { who, line } = parseCue(s.cue);
  const head = `<p class="cue ${who ? "" : "gesture"}">${who ? `<small>${esc(who)}</small>` : ""}${esc(line)}</p>`;
  if (!S.picked) {
    ui.innerHTML = `<section class="hud" aria-live="polite">${head}
      ${S.marked || !or || !s.signal ? `<p class="scene">${esc(s.scene)}</p>` : ""}
      ${S.hinted ? `<p class="hint">힌트: ${esc(s.hint)}</p>` : ""}
      ${toolMode() ? `<p class="scene"><strong>기구대에서 도구를 직접 눌러 건네세요.</strong> 아래에서 골라도 됩니다.</p><p class="hint miss" role="status"></p>` : ""}
      <div class="opts">${s.options.map((x, i) => `<button type="button" class="opt" data-act="pick" data-id="${esc(x.id)}"><kbd>${i + 1}</kbd><span>${esc(x.label)}</span></button>`).join("")}</div>
      ${S.marked && S.hinted ? "" : `<div class="row"><button type="button" class="link" data-act="help">${S.marked ? "힌트 보기" : "어디를 봐야 하나요?"}</button></div>`}
    </section>`;
    return;
  }
  const r = S.picked;
  feedback({ r, lines: explain(r, s), x: s, act: "next", label: S.i + 1 < S.deal.length ? "다음 상황" : "결과 보기" });
}
// 건네는 행동을 고르면 내 오른손이 나간다. 도구가 분명할 때만 손에 들려 준다
function reachOut(label = "") {
  if (!/건네|건넨/.test(label) || or?.hands?.busy) return;
  or?.hands?.give(Object.keys(TOOL_NAMES).find((k) => label.includes(TOOL_NAMES[k])) ?? null);
}

/* ---------- 마우스로 내 손을 움직여 기구대의 도구를 집어 건넨다 ---------- */

const TOOL_NAMES = { scissors: "가위", scalpel: "메스", gauze: "거즈", holder: "바늘집게", clamp: "지혈겸자", forceps: "핀셋" };
const toolTag = document.createElement("div"); toolTag.id = "toolTag"; toolTag.hidden = true; document.body.append(toolTag);
const toolMode = () => S.screen === "play" && !S.picked && !S.ev && Boolean(cur()?.tools) && Boolean(or?.trayAt);
function pointTool(x, y) {
  const hit = toolMode() && !or.hands.busy ? or.trayAt(x, y) : null;
  if (!or?.hands?.busy) or?.hands?.aim(hit?.at ?? null);
  toolTag.hidden = !hit?.tool;
  $("view").classList.toggle("grab", Boolean(hit?.tool));
  if (!hit?.tool) return;
  // 혼자 하기에서는 이름을 알려 주지 않는다
  toolTag.textContent = S.level === "solo" ? "집기" : TOOL_NAMES[hit.tool];
  toolTag.style.transform = `translate(${x}px, ${y}px)`;
}
function grabTool(x, y) {
  const hit = or.trayAt(x, y), s = cur();
  if (!hit.tool || or.hands.busy) return;
  const id = s.tools[hit.tool];
  if (!id) { S.tries += 1; const el = ui.querySelector(".miss"); if (el) el.textContent = `${TOOL_NAMES[hit.tool]}: 지금 찾는 도구가 아닙니다. 다시 살펴보세요.`; return; }
  toolTag.hidden = true; $("view").classList.remove("grab");
  or.lookAt("surgeon_hand");
  sound.play(hit.tool === "gauze" ? "soft" : "metal");
  or.hands.carry(hit.tool, hit.at, or.surgeonPalm, () => { sound.play(hit.tool === "gauze" ? "soft" : "metal", 0.6); if (cur() === s) pick(id); });
}
function pick(id) {
  if (S.screen !== "play" || S.picked) return;
  const s = cur();
  reachOut((s.steps ? s.steps[S.ev.step] : s)?.options?.find((x) => x.id === id)?.label);
  if (s.steps) {
    const step = s.steps[S.ev.step];
    const ok = step?.options && judgeChoice(step, id);
    if (ok) eventPick({ ...ok, id });
    return;
  }
  const r = judgeSituation(data, s.id, id);
  if (!r) return;
  S.picked = { ...r, id };
  sound.play(r.result === "wrong" ? "bad" : "good");
  S.log.push({ id: s.id, title: s.title, result: r.result, best: r.best, harm: r.harm, wait: Math.round((performance.now() - S.at) / 1000), tries: S.tries, helped: S.level === "solo" ? S.marked : S.level === "look" && (S.hinted || S.nudged) });
  S.marked = true;
  or?.lookAt(s.target);
  render();
}

/* ---------- 선배의 팁: 습관 하나, 실제로 있었던 돌발 하나, 해 볼 것 하나 ---------- */

// 결과 화면이 열리면 바로 부른다. 늦거나 실패하면 자리만 조용히 접는다
async function askTip() {
  const log = S.log.map(({ id, result, helped, seconds, wait, tries }) => ({ id, result, helped, seconds, wait, tries }));
  const mine = S.tip = { wait: true };
  try {
    const res = await fetch("/api/tip", {
      method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(14000),
      body: JSON.stringify({ surgery: S.surgery, log, seen: S.heard ?? [] }),
    });
    const out = await res.json();
    if (out.tip) { mine.out = out; S.heard = [...(S.heard ?? []), out.storyId].slice(-4); }
  } catch { /* 서버가 없으면 팁 없이 결과만 보여 준다 */ }
  mine.wait = false;
  const el = ui.querySelector(".tip");
  if (mine.out && S.screen === "result") { const { habit, story } = mine.out.tip; speak(`선배: ${`${habit} ${story}`.length <= 220 ? `${habit} ${story}` : story}`, true); }
  if (S.tip === mine && el) { el.innerHTML = tipBody(); el.hidden = !mine.out; }
}
function tipBody() {
  const t = S.tip?.out;
  if (!t) return `<h2>선배의 팁</h2><p class="dim">선배가 방금 판을 돌아보고 있어요</p>`;
  return `<h2>선배의 팁</h2><p>${esc(t.tip.habit)}</p><p class="real"><small>실제로도 있는 일</small>${esc(t.tip.story)}</p><p class="try"><small>다음에 해 볼 것</small>${esc(t.tip.next)}</p>
    <p class="fine"><a href="${esc(t.source.url)}" target="_blank" rel="noopener">이야기의 출처: ${esc(t.source.title)}</a></p>`;
}

/* ---------- 결과 ---------- */

function renderResult() {
  const good = S.log.filter((l) => l.result === "correct").length;
  const missed = S.log.filter((l) => l.result !== "correct");
  const next = LEVELS[LEVELS.findIndex((l) => l.id === S.level) + 1];
  const key = keepOne(data, S.log);
  sheet(`<p class="score"><strong>${good}</strong> / ${S.log.length}</p>
    <h1>${key ? "하나만 기억하세요" : "모두 잘 대처했습니다"}</h1>
    ${key ? `<div class="keep"><p>${esc(key.title)}</p><strong>${esc(key.best.label)}</strong></div>` : ""}
    ${S.tip?.wait || S.tip?.out ? `<section class="tip" aria-live="polite">${tipBody()}</section>` : ""}
    <div class="row">
      ${missed.length ? `<button type="button" class="btn" data-act="retry" data-focus>놓친 ${missed.length}개만 다시</button>` : next ? `<button type="button" class="btn" data-act="harder" data-focus>"${esc(next.name)}"로 다시</button>` : ""}
      <button type="button" class="btn ghost" data-act="again">새 상황으로 한 판 더</button><button type="button" class="btn ghost" data-act="to" data-id="surgery">처음으로</button>
    </div>
    <details class="all"><summary>전체 보기</summary><ul class="list">${S.log.map((l) => `<li><span class="tag ${RESULT[l.result][1]}">${l.result === "correct" ? "잘함" : l.result === "varies" ? "병원마다 다름" : "다시 보기"}</span>${esc(l.title)}${l.seconds ? ` <small>${l.seconds}초 만에 발견</small>` : ""}</li>`).join("")}</ul>
      <p class="fine">한 판의 기록이라 실력을 단정하지 않습니다.${S.aiRun ? " 장면과 대사는 AI가 썼고, 정답과 설명은 저장된 자료입니다." : ""}</p></details>`);
}

/* ---------- 선배: 안경 자막과 목소리. 고르기 전에는 힌트만 온다 ---------- */

const senior = { el: $("senior"), box: $("seniorBox"), say: $("seniorSay"), at: null, turn: 0, before: [] };
// 자막은 쌓지 않는다. 읽을 만큼 머물다 사라진다
function seniorSay(text, { me = false, hold } = {}) {
  clearTimeout(senior.fade); clearTimeout(senior.gone);
  senior.say.className = me ? "me" : "";
  senior.say.firstElementChild.textContent = me ? "나" : "선배";
  senior.say.lastElementChild.innerHTML = text.split(" ").map((w, i) => `<span style="--i:${me ? 0 : i}">${esc(w)}</span>`).join(" ");
  senior.say.hidden = false;
  const ms = hold ?? Math.max(5500, 2500 + text.length * 130);
  senior.fade = setTimeout(() => senior.say.classList.add("out"), ms);
  senior.gone = setTimeout(() => { senior.say.hidden = true; }, ms + 500);
}
function seniorOpen(open) {
  senior.box.hidden = !open;
  if (!open) hearStop();
  $("seniorBtn").setAttribute("aria-expanded", open);
  $("seniorBtn").textContent = open ? "닫기" : "선배에게 묻기";
}
// 상황이 바뀌면 대화를 새로 시작한다
function seniorSync() {
  const play = S.screen === "play" && !(S.ev && S.ev.step >= cur().steps.length);
  senior.el.hidden = !play;
  if (!play) { clearTimeout(senior.wait); senior.at = null; senior.say.hidden = true; return seniorOpen(false); }
  const at = `${S.i}/${cur().id}/${S.ev?.step ?? ""}`;
  if (S.picked) clearTimeout(senior.wait);
  if (senior.at === at) return;
  senior.at = at; senior.turn = 0; senior.before = []; senior.say.hidden = true;
  seniorOpen(false);
  if (S.i === 0 && !S.ev) seniorSay("옆에 있을게. 막히면 불러.", { hold: 3600 });
  // "볼 곳만"에서 오래 머뭇거리면 선배가 먼저 말을 건다
  clearTimeout(senior.wait);
  if (S.level === "look") senior.wait = setTimeout(() => { if (senior.at === at && !S.picked && !senior.turn && !or?.hands?.busy) { S.nudged = true; if (S.ev) S.ev.helped = true; seniorAsk("", true); } }, 16000);
}
async function seniorAsk(question, nudge = false) {
  const q = question.trim();
  if ((!q && !nudge) || senior.busy) return;
  const s = cur(), at = senior.at;
  const stepId = S.ev ? (S.ev.step === -1 ? "find" : s.steps[S.ev.step].id) : undefined;
  if (q) { seniorSay(q, { me: true, hold: 12000 }); seniorOpen(false); }
  senior.busy = true; $("seniorBtn").classList.add("live");
  let reply = null;
  try {
    const res = await fetch("/api/senior", {
      method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(14000),
      body: JSON.stringify({ situationId: s.id, stepId, question: q, nudge, turn: senior.turn, before: senior.before, answered: Boolean(S.picked), pickedId: S.picked?.id }),
    });
    reply = (await res.json()).reply;
  } catch { /* 서버가 없으면 저장된 힌트를 보여 준다 */ }
  senior.busy = false; $("seniorBtn").classList.remove("live");
  if (senior.at !== at) return;
  const text = reply ?? (S.ev ? s.steps[S.ev.step]?.hint ?? "조금 전과 달라진 곳을 찾아봐." : s.hint);
  senior.turn += 1; senior.before = [...senior.before, text].slice(-2);
  sound.play("glass");
  seniorSay(text);
  speak(`선배: ${text}`, true);
}
// 누르면 바로 듣는다 (브라우저가 음성 인식을 지원할 때, 크롬). 예시 질문은 없다. 글로 물어도 된다
const Listen = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
function hearStop() { const r = rec; rec = null; $("seniorHear").hidden = true; try { r?.abort(); } catch { /* 이미 끝남 */ } }
function hear() {
  if (!Listen || rec) return;
  sound.stop(); synth?.cancel();
  const r = rec = new Listen(); r.lang = "ko-KR"; r.interimResults = true;
  r.onresult = (e) => { const x = e.results[e.results.length - 1], t = x[0].transcript; seniorSay(t, { me: true, hold: 12000 }); if (x.isFinal) { hearStop(); seniorAsk(t); } };
  r.onerror = (e) => { if (rec === r && e.error !== "aborted" && e.error !== "no-speech") $("seniorHear").lastElementChild.textContent = "마이크를 쓸 수 없어요. 글로 물어보세요"; };
  r.onend = () => { if (rec === r) { rec = null; $("seniorHear").hidden = /글로/.test($("seniorHear").textContent) ? false : true; } };
  try { r.start(); $("seniorHear").lastElementChild.textContent = "듣고 있어요. 말해 보세요"; $("seniorHear").hidden = false; } catch { rec = null; }
}
$("seniorBtn").onclick = () => { const open = senior.box.hidden; seniorOpen(open); if (open) { hear(); $("seniorQ").focus(); } };
$("seniorQ").oninput = () => hearStop(); // 글로 쓰기 시작하면 듣기를 멈춘다
$("seniorForm").onsubmit = (e) => { e.preventDefault(); seniorAsk($("seniorQ").value); $("seniorQ").value = ""; };

/* ---------- 공통 ---------- */

function render() {
  const play = S.screen === "play";
  $("quit").hidden = !play;
  $("where").textContent = play ? `${surgeryName()} · 상황 ${S.i + 1} / ${S.deal.length}` : "수술실 1인칭 연습";
  soundButton();
  if (!play) { ring.hidden = true; arrow.hidden = true; }
  ({ home: renderHome, surgery: renderSurgery, level: renderLevel, ready: renderReady, play: renderPlay, result: renderResult })[S.screen]();
  seniorSync();
}
function go(screen) {
  S.screen = screen;
  if (screen !== "play") { synth?.cancel(); sound.enter(false); or?.clear(); or?.home(); }
  render();
}
const ACT = {
  surgery: (id) => { S.surgery = id; or?.setSurgery(id); if (S.plan?.surgery !== id || S.plan.used) askPlan(); go("level"); },
  level: (id) => { S.level = id; go("ready"); },
  to: (id) => go(id),
  start: () => start(),
  pick,
  eventOnly: () => start(em.events.filter((e) => e.surgery === S.surgery).map((e) => e.id)),
  help: () => {
    if (S.ev?.step === -1) S.ev.helped = true;
    if (!S.marked) S.marked = true; else S.hinted = true;
    renderPlay();
  },
  center: () => inspect(innerWidth / 2, (60 + ui.querySelector(".hud").getBoundingClientRect().top) / 2),
  kit: (id) => {
    const k = S.ev.kit;
    if (!k.delete(id)) k.add(id);
    const b = ui.querySelector(`[data-act=kit][data-id="${id}"]`);
    b.setAttribute("aria-pressed", k.has(id));
    ui.querySelector("[data-act=kitDone]").disabled = k.size === 0;
  },
  kitDone: () => eventPick({ ...judgeKit(cur().steps[S.ev.step], [...S.ev.kit]), id: [...S.ev.kit][0] }),
  eventNext,
  next: () => {
    if (S.ev) logEvent();
    S.i += 1;
    if (S.i < S.deal.length) return begin();
    S.missed = S.log.filter((l) => l.result !== "correct").map((l) => l.id);
    S.recent = S.log.map((l) => l.id);
    askTip();
    go("result");
    askPlan(); // 다음 판은 이번에 놓친 것을 반영해 미리 짠다
  },
  again: () => start(),
  retry: () => start(S.log.filter((l) => l.result !== "correct").map((l) => l.id)),
  harder: () => { S.level = LEVELS[LEVELS.findIndex((l) => l.id === S.level) + 1].id; start(); },
};
ui.addEventListener("click", (e) => {
  sound.start(); // 브라우저는 누른 뒤에만 소리를 낼 수 있다
  const b = e.target.closest("[data-act]");
  if (b) ACT[b.dataset.act](b.dataset.id);
});
$("quit").onclick = () => go("surgery");
arrow.onclick = () => or?.lookAt(lookTarget()); // 화살표는 장면이 있을 때만 보인다
// 끌기와 누르기를 구분해, 누른 곳만 확인한다
let down = null;
$("view").addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; });
$("view").addEventListener("pointerup", (e) => {
  if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 7) { if (toolMode()) grabTool(e.clientX, e.clientY); else inspect(e.clientX, e.clientY); }
  down = null;
});
$("view").addEventListener("pointermove", (e) => pointTool(e.clientX, e.clientY));
$("view").addEventListener("pointerleave", () => { toolTag.hidden = true; or?.hands?.aim(null); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") seniorOpen(false);
  if (S.screen !== "play" || e.metaKey || e.ctrlKey || e.altKey || e.target.matches("input")) return;
  const turn = { ArrowLeft: [0.16, 0], ArrowRight: [-0.16, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[e.key];
  if (turn) { or?.turn(...turn); e.preventDefault(); }
  else if (!S.picked && /^[1-9]$/.test(e.key)) { const n = Number(e.key) - 1; const now = S.ev ? cur().steps[S.ev.step] : cur(); if (now?.options?.[n]) pick(now.options[n].id); else if (now?.items?.[n]) ACT.kit(now.items[n].id); }
});

// 동그라미와 "이쪽을 보세요" 화살표를 매 프레임 물체 위치에 맞춘다
// 이벤트 중에는 두 번째 기구대가 들어온 뒤 그쪽을 가리킨다
function lookTarget() {
  const s = cur();
  return S.ev && s.steps[S.ev.step - 1]?.kind === "kit" ? "second_table" : s.target;
}
function track() {
  or.hands?.show(S.screen === "play");
  if (S.screen !== "play" || !S.marked || (S.ev && (!or.stage || S.ev.step >= cur().steps.length))) { ring.hidden = true; arrow.hidden = true; return; }
  const name = lookTarget();
  const p = or.project(name);
  // 안내창 뒤에 가려진 것은 안 보이는 것으로 친다
  const box = ui.querySelector(".hud")?.getBoundingClientRect();
  const seen = p.visible && !(box && p.y + Math.min(p.r, 40) > box.top && p.x > box.left && p.x < box.right);
  // 도구를 집으려고 기구대를 보는 동안에는 위쪽 글자와 겹치는 동그라미와 화살표를 감춘다
  if (toolMode() && !(seen && p.y - p.r > 70)) { ring.hidden = arrow.hidden = true; return; }
  ring.hidden = !seen; arrow.hidden = seen;
  if (seen) {
    const r = Math.max(30, Math.min(p.r, innerHeight * 0.3));
    ring.style.width = ring.style.height = `${r * 2}px`;
    ring.style.transform = `translate(${p.x - r}px, ${p.y - r}px)`;
    ring.firstElementChild.textContent = targetNames[name];
    return;
  }
  const w = arrow.offsetWidth, h = arrow.offsetHeight;
  const hud = box?.top ?? innerHeight;
  const cx = innerWidth / 2, cy = (60 + hud) / 2;
  const x = Math.min(innerWidth - w - 22, Math.max(22, cx + Math.cos(p.angle) * innerWidth - w / 2));
  const chat = $("seniorBtn").getBoundingClientRect(); // 위쪽에 있는 선배 버튼과 겹치지 않게 그 아래로
  const say = senior.say.hidden ? 0 : senior.say.getBoundingClientRect().bottom + 10;
  const top = Math.max(say, chat.top < innerHeight / 2 ? chat.bottom + 12 : 64);
  const y = Math.min(hud - h - 14, Math.max(top, cy + Math.sin(p.angle) * innerHeight - h / 2));
  arrow.style.transform = `translate(${x}px, ${y}px)`;
  arrow.firstElementChild.style.transform = `rotate(${p.angle}rad)`;
}

async function init() {
  try {
    [data, em] = await Promise.all(["situations.json", "emergencies.json"].map(async (f) => (await fetch(f)).json()));
    sources = { ...data.sources, ...em.sources }; targetNames = { ...data.targets, ...em.targets };
  } catch {
    ui.innerHTML = `<section class="sheet"><p>상황 파일을 불러오지 못했습니다. 서버를 켠 뒤 다시 열어 주세요.</p></section>`;
    return;
  }
  render();
  try {
    const { createOR } = await import("./or-scene.js");
    or = createOR($("view"));
    or.onFrame(track);
    or.onHit((kind, v) => sound.play(kind, v)); // 바닥에 부딪히는 순간과 세기에 맞춰 소리가 난다
    if (S.surgery) or.setSurgery(S.surgery);
    if (S.screen === "play" && !cur().steps) or.play(cur().id, cur().target);
  } catch (err) {
    console.warn("3D 장면을 불러오지 못해 글로만 진행합니다.", err); // 장면이 없으면 상황 설명을 늘 보여 준다
  }
  synth?.addEventListener?.("voiceschanged", soundButton);
  window.__or = or; window.__sound = sound; // 화면 점검용
}
init();
