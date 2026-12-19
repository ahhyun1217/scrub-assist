// 수술 중 안경 화면(시안). 팀 시나리오의 한 대목을 1인칭으로 흘려 보낸다: 다음 기구 → 전달 → 개복 전환 → 선배에게 묻기 → 거즈 세기 → 봉합 전 확인.
// 모든 움직임은 clock 하나로 계산한다. 그래서 화면 녹화(record.mjs)가 한 장씩 그려도 똑같이 나온다.
import { makeSound } from "./or-sound.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const opts = new URLSearchParams(location.search);
const sound = makeSound();
const hud = $("hud"), lines = $("lines");
const COLOR = { c: "var(--c)", amber: "var(--amber)", red: "var(--red)", green: "var(--green)" };
const ease = (x) => 1 - (1 - Math.max(0, Math.min(1, x))) ** 3;

let or = null, live = null, clock = 0, flow = null, wait = null, auto = false, stage = "ready", done = false, asking = false, gate = null;
const els = {}; // 안경에 떠 있는 것들. 이름 → { t0, ... }
const events = []; // 녹화할 때 소리를 맞추기 위한 기록
const LINES = [
  ["나", "수술 시작."], ["집도의", "좋아요, 잘 보이네요. 클립 주세요."], ["집도의", "잠깐, 피가 안 잡히네요."], ["집도의", "열겠습니다. 개복으로 갈게요."],
  ["순회", "큰 거즈 가져왔어요. 같이 세요."], ["나", "선배, 저 지금 뭐부터 챙겨야 해요?"], ["순회", "하나, 둘, 셋, 넷, 다섯. 다섯 장 맞아요."],
  ["집도의", "큰 거즈 두 장 넣습니다."], ["집도의", "다 됐네요. 이제 닫을게요."], ["나", "선생님, 장부에 거즈 한 장이 남아 있습니다."], ["집도의", "잠깐만요. 여기 있네요, 꺼냈습니다."],
  ["집도의", "클립 주세요."], ["집도의", "클립이요, 클립."], ["집도의", "그거 말고요."], ["집도의", "제가 집을게요."], ["집도의", "개복 세트 열어 주세요."], ["순회", "제가 열게요."],
  ["순회", "한 장씩 펼쳐 주세요."], ["순회", "제가 마저 셀게요. 다섯 장 맞아요."], ["순회", "다섯 장 맞아요."], ["집도의", "잠깐, 장부에 거즈가 남았네요. 꺼냈습니다."], ["순회", "바닥에 떨어진 게 있어요. 제가 챙길게요."], ["나", "선생님, 장부에 거즈가 남아 있습니다."],
];
const length = new Map();
const secs = (who, text) => length.get(`${who}|${text}`) ?? 0.7 + text.length * 0.15;

/* ---------- 떠 있는 것을 올리고 내리기 ---------- */

const show = (name, v) => { els[name] = { ...v, t0: clock }; };
const hide = (...names) => names.forEach((n) => { if (els[n] && els[n].out === undefined) els[n].out = clock; });
const fx = (name, v) => { events.push({ t: clock, fx: name, v }); sound.play(name, v); };
// 방 안 사람의 말은 아래 자막, 내 말은 가운데 말풍선, 선배 말은 위쪽 안경 자막
function say(who, text) {
  const d = secs(who, text);
  events.push({ t: clock, who, text });
  show(who === "나" ? "voice" : who === "선배" ? "senior" : "sub", { who, text, d });
  sound.say(who, text, { ear: who === "선배", pan: who === "순회" ? 0.5 : 0 });
  return d + 0.35;
}
async function askSenior(question) {
  if (asking) return;
  asking = true; show("thinking", {});
  let reply = null;
  try {
    const r = await fetch("/api/assist", { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(10000), body: JSON.stringify({ stage, question }) });
    reply = (await r.json()).reply;
  } catch { /* 서버가 없으면 저장된 답 */ }
  reply ??= live.stages.find((s) => s.id === stage).reply;
  length.set(`선배|${reply}`, await sound.length("선배", reply) ?? undefined);
  asking = false; delete els.thinking; answer = reply;
}
let answer = null;
// 손으로 넘길 때는 누를 때까지, 자동일 때는 sec초 뒤에 넘어간다
const until = (label, sec) => { gate = { label, at: clock + sec, open: false }; return () => gate.open || (auto && clock >= gate.at); };

/* ---------- 흐름 ---------- */

const P = { clip: [0.02, 0], palm: () => or.surgeonPalm() };
function* story() {
  const title = (id) => { stage = id; return live.stages.find((s) => s.id === id).title; };
  yield 0.6;
  yield say("나", "수술 시작."); hide("voice"); fx("good");
  show("panel", { title: title("ready"), lines: ["복강경 담낭절제술 (가상) · 집도의 A", ["개복 전환 대비 세트 위치 확인", "amber"], ["체내 거즈 장부 준비 ✓", "green"], "순서는 현장 상황에 맞춰 바뀝니다"] });
  yield 1.1; show("ledger", { count: 10, body: 0 });
  yield until("다음 기구 보기", 2.4);

  // 다음 기구 안내
  fx("glass"); or.lookAt("tray_view");
  show("panel", { title: title("clip"), lines: ["곧 필요할 수 있어요", { s: "클립 어플라이어" }, { s: "클립 추가분" }] });
  yield 1.0; show("point", { at: () => or.trayPoint(...P.clip), r: 58, label: "클립 어플라이어" });
  yield 1.7;
  or.handOut(); yield say("집도의", "좋아요, 잘 보이네요. 클립 주세요.");
  hide("sub"); yield until("클립 어플라이어 건네기", 0.2);
  let given = false; hide("point"); fx("metal", 0.7);
  or.hands.carry("clip", or.trayPoint(...P.clip), or.surgeonPalm, () => { given = true; }); or.liveTray(false);
  yield 0.35; or.lookAt("surgeon_hand");
  yield () => given; fx("metal", 0.5);
  show("panel", { title: "전달 완료 ✓", color: "green", lines: ["곧 필요할 수 있어요", { s: "복강경 가위" }] });
  yield 1.0; or.handBack(); yield until("계속", 1.6);

  // 개복 전환
  or.stage("em_convert", 1); or.lookAt(or.at("monitor").setY(1.72)); hide("panel"); sound.enter(true, 96); events.push({ t: clock, bpm: 96 });
  yield 0.3; let d = say("집도의", "잠깐, 피가 안 잡히네요."); yield 0.25;
  fx("alert"); show("alert", { title: "출혈", color: "red", lines: ["개복 세트 위치 확인"] }); yield d - 0.25;
  or.lookAt("surgeon_hand"); d = say("집도의", "열겠습니다. 개복으로 갈게요."); yield 0.5;
  fx("alert"); or.stage("em_convert", 2); show("alert", { title: "개복 전환", color: "red", lines: ["개복 세트 · 견인기 먼저"] });
  show("panel", { title: title("conversion"), full: true, color: "red", lines: [{ s: "개복 세트 · 견인기 열기" }, { s: "새 거즈는 순회와 함께 세기" }, ["몸 안에 물건이 남기 쉬운 때", "amber"]] });
  yield d - 0.5; hide("sub"); or.lookAt("second_table");
  yield 0.7; show("tag1", { at: "circulator", dy: 120, text: "순회 · 거즈 가져오는 중" }); show("point", { at: "second_table", r: 92, color: "amber", label: "개복 세트 · 견인기" });
  yield until("선배에게 묻기", 1.8); els.panel.lines[0].ok = true; fx("good"); hide("tag1", "point", "alert");

  // 선배에게 묻기: 실제 AI가 대답한다
  yield say("나", "선배, 저 지금 뭐부터 챙겨야 해요?");
  askSenior("선배, 저 지금 뭐부터 챙겨야 해요?"); yield 0.5; yield () => answer !== null;
  hide("voice"); fx("glass"); const a = answer; answer = null; yield say("선배", a); yield 0.6; hide("senior");
  yield until("거즈 세기", 0.3);

  // 큰 거즈 함께 세기
  or.lookAt(or.at("circulator").setY(1.28)); yield say("순회", "큰 거즈 가져왔어요. 같이 세요.");
  show("panel", { title: title("count"), lines: ["스크럽: 한 장씩 펼쳐 보이기", "순회: 함께 세고 입력", ["", "c"]] });
  yield 0.5;
  d = say("순회", "하나, 둘, 셋, 넷, 다섯. 다섯 장 맞아요.");
  or.hands.give("gauze");
  for (let i = 1; i <= 5; i += 1) { if (i === 4) or.hands.give("gauze"); yield (d * 0.6) / 5; els.panel.lines[2] = [`${Array.from({ length: i }, (_, k) => k + 1).join(" · ")} 확인`, "c"]; fx("glass"); }
  yield d * 0.4; hide("sub");
  els.panel.lines[3] = ["포장 수량과 일치 ✓ 장부에 +5", "green"]; els.panel.full = true; ledger(15, 0); fx("good");
  yield until("계속", 1.8);

  // 개복한 뒤
  or.stage("em_convert", 3); or.lookAt(or.at("abdomen").setY(1.42)); hide("panel"); yield 1.6;
  yield say("집도의", "큰 거즈 두 장 넣습니다."); hide("sub"); ledger(15, 2, "amber"); fx("soft");
  show("panel", { title: "몸 안에 큰 거즈 2장", color: "amber", lines: ["꺼낼 때까지 장부에 남습니다"] });
  yield until("계속", 2.6); hide("panel");
  show("note", { text: "잠시 뒤 · 담낭을 떼어 냄" }); yield 1.0; ledger(15, 1, "amber"); yield 1.5; hide("note");

  // 봉합 전 확인: 고르게 하지 않고 경고만 띄운다. 장부가 0이 될 때까지 남아 있다
  title("close"); d = say("집도의", "다 됐네요. 이제 닫을게요."); yield 0.6;
  fx("alert"); show("alert", { title: "몸 안에 거즈 1장", color: "amber", lines: ["마지막 기록: 간 바닥", "닫기 전에 집도의와 확인하세요"] });
  show("point", { at: "abdomen", r: 70, color: "amber", label: "간 바닥" });
  yield d - 0.6; hide("sub"); yield until("집도의에게 알리기", 0.8);
  yield say("나", "선생님, 장부에 거즈 한 장이 남아 있습니다."); hide("voice");
  yield say("집도의", "잠깐만요. 여기 있네요, 꺼냈습니다."); hide("sub", "point", "alert"); ledger(15, 0, "green"); fx("good");
  show("panel", { title: "다시 세기 완료 ✓", color: "green", lines: ["거즈 15장 · 지금 체내 0장", "닫을지는 집도의가 정합니다"] });
  yield until("마치기", 2.8); hide("panel", "ledger"); sound.enter(false); events.push({ t: clock, bpm: 0 });
  show("end", {}); yield 3.4; done = true;
}

/* ---------- 시험: 선택지도 미리 알림도 없다. 집도의는 기다려 주지 않는다 ---------- */

const score = { tasks: [], wrong: 0, asks: 0 };
let exam = false, click = null;
const near = (name, px) => (x, y) => { const p = or.project(name); return Math.hypot(p.x - x, p.y - y) < px; };
function onClip(x, y) {
  const h = or.trayAt(x, y); if (!h) return false;
  for (let i = -0.19; i <= 0.16; i += 0.035) for (const z of [0, 0.045]) if (h.at.distanceTo(or.trayPoint(i, z)) < 0.045) return true;
  return h.tool ? "wrong" : false;
}
// 할 일 하나. 제때 하면 통과, 반쯤 지나면 재촉하고, 끝까지 못 하면 놓친 것으로 남는다
function* doTask(label, limit, hit, nudge, tip) {
  const t0 = clock; let ok = false, nudged = false;
  show("hint", { text: tip });
  click = (x, y) => { const r = hit(x, y); if (r === true) ok = true; else if (r === "wrong") { score.wrong += 1; fx("bad"); say("집도의", "그거 말고요."); } };
  while (!ok && clock - t0 < limit) { if (!nudged && nudge && clock - t0 > limit * 0.5) { nudged = true; say(...nudge); } yield 0.05; }
  click = null; hide("sub", "hint");
  score.tasks.push({ label, ok, sec: clock - t0, late: ok && nudged });
  return ok;
}
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const ASKS = [
  { tool: "clip", name: "클립 어플라이어", line: "클립 주세요.", nudge: "클립이요, 클립." }, { tool: "scissors", name: "가위", line: "가위 주세요.", nudge: "가위요, 가위." },
  { tool: "forceps", name: "핀셋", line: "핀셋 주세요.", nudge: "핀셋이요, 핀셋." }, { tool: "clamp", name: "지혈겸자", line: "겸자 주세요.", nudge: "겸자요, 겸자." },
];
const DROPS = [{ drop: "needle_drop", name: "떨어진 바늘 알리기", me: "바늘이 떨어졌습니다. 확인 부탁드립니다." }, { drop: "instrument_drop", name: "떨어진 기구 알리기", me: "기구가 떨어졌습니다. 새것으로 바꾸겠습니다." }];
function* test() {
  const title = (id) => { stage = id; };
  const remain = Math.random() < 0.5 ? 1 : 2, place = shuffle(["간 바닥", "장 옆", "간 아래"])[0];
  yield 0.6; yield say("나", "수술 시작."); hide("voice"); fx("good"); title("ready");
  show("panel", { title: "오늘 수술 · 복강경 담낭절제술 (가상)", full: true, lines: ["집도의 A · 나는 스크럽 간호사", ["시험 · 실제 상황처럼 진행합니다", "amber"], "선택지와 미리 알림이 없습니다", "집도의의 말을 듣고 직접 움직이세요", "화면을 끌면 둘러봅니다", "막히면 선배에게 물어도 됩니다"] });
  show("ledger", { count: 10, body: 0 }); yield 6; hide("panel"); title("clip"); yield 1.5;

  // 1. 매번 다른 앞부분: 기구 요청 두 개와, 열 번에 여섯 번은 떨어지는 물건이 무작위 순서로 온다
  const parts = shuffle([...shuffle(ASKS).slice(0, 2), ...(Math.random() < 0.6 ? [shuffle(DROPS)[0]] : [])]);
  for (const t of parts) {
    if (t.drop) {
      or.play(t.drop, "floor"); yield 0.9;
      const ok = yield* doTask(t.name, 12, near("floor", 130), null, "본 것이 있으면 눌러서 알리세요");
      if (ok) { yield say("나", t.me); hide("voice"); fx("good"); } else { yield say("순회", "바닥에 떨어진 게 있어요. 제가 챙길게요."); hide("sub"); }
    } else {
      let from = null;
      const hit = (x, y) => { const h = or.trayAt(x, y), clip = onClip(x, y) === true; if (!h) return false; if (t.tool === "clip" ? clip : h.tool === t.tool) { from = t.tool === "clip" ? or.trayPoint(...P.clip) : h.at; return true; } return h.tool || clip ? "wrong" : false; };
      or.handOut(); say("집도의", t.line); or.lookAt("tray_view");
      const ok = yield* doTask(`${t.name} 건네기`, 18, hit, ["집도의", t.nudge], "기구대에서 직접 집어 건네세요");
      if (ok) { let given = false; fx("metal", 0.7); or.hands.carry(t.tool, from, or.surgeonPalm, () => { given = true; }); if (t.tool === "clip") or.liveTray(false); yield 0.35; or.lookAt("surgeon_hand"); yield () => given; fx("metal", 0.5); }
      else { yield say("집도의", "제가 집을게요."); hide("sub"); }
      yield 1.0; or.handBack();
    }
    yield 1.2 + Math.random() * 2.2;
  }
  or.liveTray(false); or.home(); yield 0.6 + Math.random() * 2.5;
  let ok = false;

  // 2. 개복 전환: 경고는 뜨지만 무엇을 열지는 알려 주지 않는다
  or.stage("em_convert", 1); or.lookAt(or.at("monitor").setY(1.72)); sound.enter(true, 96);
  yield 0.3; let d = say("집도의", "잠깐, 피가 안 잡히네요."); yield 0.25;
  fx("alert"); show("alert", { title: "출혈", color: "red", lines: ["집도의의 말에 집중하세요"] }); yield d - 0.25;
  or.lookAt("surgeon_hand"); title("conversion"); d = say("집도의", "열겠습니다. 개복으로 갈게요."); yield 0.5;
  fx("alert"); or.stage("em_convert", 2); show("alert", { title: "개복 전환", color: "red", lines: ["지금 필요한 것을 준비하세요"] }); yield d - 0.5;
  ok = yield* doTask("개복 세트 열기", 16, near("second_table", 150), ["집도의", "개복 세트 열어 주세요."], "준비할 것을 찾아서 누르세요");
  hide("alert"); if (ok) fx("good"); else { yield say("순회", "제가 열게요."); hide("sub"); }

  // 3. 큰 거즈 함께 세기
  title("count"); or.lookAt(or.at("circulator").setY(1.28)); yield say("순회", "큰 거즈 가져왔어요. 같이 세요.");
  let n = 0; say("순회", "한 장씩 펼쳐 주세요.");
  ok = yield* doTask("거즈 5장 함께 세기", 14, () => { n += 1; fx("glass"); if (n % 2) or.hands.give("gauze"); show("note", { text: `${n}장` }); return n >= 5; }, null, "화면을 눌러 한 장씩 펼쳐 보이세요");
  hide("note"); yield say("순회", ok ? "다섯 장 맞아요." : "제가 마저 셀게요. 다섯 장 맞아요."); hide("sub"); ledger(15, 0); fx("good"); yield 1.2;

  // 4. 개복한 뒤, 닫기 전에 알리기
  or.stage("em_convert", 3); or.lookAt(or.at("abdomen").setY(1.42)); yield 1.6;
  yield say("집도의", "큰 거즈 두 장 넣습니다."); hide("sub"); ledger(15, 2, "amber"); fx("soft"); yield 2.2;
  show("note", { text: "잠시 뒤 · 담낭을 떼어 냄" }); yield 1.0; ledger(15, remain, "amber"); yield 1.5; hide("note");
  title("close"); d = say("집도의", "다 됐네요. 이제 닫을게요."); yield 0.6;
  fx("alert"); show("alert", { title: `몸 안에 거즈 ${remain}장`, color: "amber", lines: [`마지막 기록: ${place}`] }); yield d - 0.6;
  ok = yield* doTask("닫기 전에 집도의에게 알리기", 9, (x, y) => near("abdomen", 230)(x, y) || near("surgeon_hand", 230)(x, y), null, "집도의를 눌러 말하세요");
  if (ok) { yield say("나", "선생님, 장부에 거즈가 남아 있습니다."); hide("voice"); yield say("집도의", "잠깐만요. 여기 있네요, 꺼냈습니다."); }
  else yield say("집도의", "잠깐, 장부에 거즈가 남았네요. 꺼냈습니다.");
  hide("sub", "alert"); ledger(15, 0, "green"); fx("good"); yield 1.6; hide("ledger"); sound.enter(false);
  show("report", {}); done = true;
}
const ledger = (count, body, color) => { els.ledger = { ...els.ledger, count, body, color, bump: clock }; };

/* ---------- 그리기 ---------- */

const typed = (text, t) => esc(text.slice(0, Math.max(0, Math.floor(t * 40))));
const rows = (e, t) => e.lines.map((l, i) => { if (l.s) return `<p class="item${l.ok ? " ok" : ""}"><i>${l.ok ? "✓" : ""}</i>${esc(l.s)}</p>`; const [s, c] = Array.isArray(l) ? l : [l]; return `<p style="color:${c ? `color-mix(in srgb, ${COLOR[c]} 55%, white)` : "inherit"}">${e.full ? esc(s) : typed(s, t - 0.25 - i * 0.3)}</p>`; }).join("");
const DRAW = {
  panel: (e, t) => `<div class="box" style="--k:${COLOR[e.color ?? "c"]};left:24px;top:62px;min-width:290px;max-width:400px;transform:translateX(${(ease(t / 0.35) - 1) * 40}px)"><h2>${esc(e.title)}</h2>${rows(e, t)}</div>`,
  ledger: (e) => { const b = e.bump === undefined ? 0 : Math.max(0, 1 - (clock - e.bump) / 0.6); if (!ledgerOpen) return `<div class="tag ledger mini" data-ledger style="--k:${COLOR[e.color ?? "c"]};right:24px;top:62px;left:auto;transform:none">거즈 장부 · 체내 ${e.body}</div>`; return `<div data-ledger class="box ledger" style="--k:${COLOR[e.color ?? "c"]};right:24px;top:62px;box-shadow:0 0 ${b * 34}px ${COLOR[e.color ?? "c"]}"><h2>체내 거즈 장부</h2><b>${e.count}</b><span>카운트 기록</span><b>${e.body}</b><span style="margin-right:0">지금 체내</span></div>`; },
  tag1: (e) => { const p = or.project(e.at); return p.visible || p.x > 0 ? `<div class="tag" style="--k:${COLOR.c};left:${Math.max(130, Math.min(innerWidth - 130, p.x))}px;top:${Math.max(230, p.y + e.dy)}px">${esc(e.text)}</div>` : ""; },
  voice: (e, t) => `<div class="voice"><s>${[0, 1, 2, 3, 4].map((i) => `<u style="height:${t < e.d ? 6 + Math.abs(Math.sin(t * 9 + i * 1.3)) * 16 : 4}px"></u>`).join("")}</s>“${esc(e.text)}”</div>`,
  senior: (e, t) => `<div class="senior"><small>선배</small><p>${e.text.split(" ").map((w, i) => `<span style="opacity:${ease((t - i * 0.09) / 0.3)}">${esc(w)}</span>`).join(" ")}</p></div>`,
  thinking: (e, t) => `<div class="senior"><small>선배</small><p>${"·".repeat(1 + (Math.floor(t * 3) % 3))}</p></div>`,
  sub: (e) => `<div class="sub"><small>${esc(e.who)}</small>${esc(e.text)}</div>`,
  note: (e) => `<div class="note">${esc(e.text)}</div>`,
  // 급한 것은 글자를 흘리지 않고 한 번에 크게 띄운다
  alert: (e, t) => `<div class="box alert" style="--k:${COLOR[e.color]};--p:${(0.5 + 0.5 * Math.cos(t * 4)).toFixed(2)}"><h2><i>!</i>${esc(e.title)}</h2>${e.lines.map((l) => `<p>${esc(l)}</p>`).join("")}</div>`,
  hint: (e) => `<div class="sub hintbar">${esc(e.text)}</div>`,
  report: () => { const pass = score.tasks.filter((t) => t.ok).length; return `<div class="end"><div class="box report"><h2>시험 결과 · ${pass} / ${score.tasks.length}</h2>${score.tasks.map((t) => `<p class="item${t.ok ? " ok" : ""}"><i>${t.ok ? "✓" : "✕"}</i>${esc(t.label)}<em>${t.ok ? `${t.sec.toFixed(1)}초${t.late ? " · 재촉받음" : ""}` : "놓침"}</em></p>`).join("")}<p class="fine">틀린 기구 ${score.wrong}번 · 선배에게 물음 ${score.asks}번 (물어보는 것은 감점이 아닙니다)</p><p class="fine">가상 시나리오입니다. 점수는 연습용이며 실제 평가가 아닙니다.</p><nav><a href="live.html">다시 보기</a><a href="or.html">연습하러 가기</a></nav></div></div>`; },
  end: () => `<div class="end"><h1>안경은 안내하고, 판단은 사람이</h1><p>공개 자료를 바탕으로 만든 가상 시나리오 · 안경 화면은 시안입니다</p></div>`,
  point: (e, t) => { if (t < 0.6) return ""; const p = or.project(typeof e.at === "function" ? e.at() : e.at); return `<div class="tag" style="--k:${COLOR[e.color ?? "c"]};left:${p.x}px;top:${p.y + e.r + 54}px">${esc(e.label)}</div>`; },
};
const html = {};
function draw() {
  for (const [name, e] of Object.entries(els)) {
    const a = Math.min(ease((clock - e.t0) / (name === "alert" ? 0.1 : 0.3)), e.out === undefined ? 1 : 1 - ease((clock - e.out) / 0.25));
    if (e.out !== undefined && a <= 0) { delete els[name]; continue; }
    let box = hud.querySelector(`[data-n="${name}"]`);
    if (!box) { box = document.createElement("div"); box.dataset.n = name; hud.append(box); html[name] = null; }
    box.style.setProperty("--a", a);
    const h = DRAW[name](e, clock - e.t0);
    if (h !== html[name]) { html[name] = h; box.innerHTML = h; }
  }
  for (const box of [...hud.children]) if (!els[box.dataset.n]) box.remove();
  // 안경다리에서 물건까지 이어지는 선과 동그라미
  const e = els.point; let svg = "";
  if (e) {
    const p = or.project(typeof e.at === "function" ? e.at() : e.at), t = clock - e.t0, k = ease(t / 0.6), c = COLOR[e.color ?? "c"];
    const x0 = innerWidth - 40, y0 = innerHeight * 0.3, x = x0 + (p.x - x0) * k, y = y0 + (p.y - y0) * k, r = e.r * (1.25 - 0.25 * ease((t - 0.5) / 0.4)), L = Math.hypot(p.x - x0, p.y - y0) || 1;
    const ex = x - ((p.x - x0) / L) * r * (k === 1 ? 1 : 0), ey = y - ((p.y - y0) / L) * r * (k === 1 ? 1 : 0), o = e.out === undefined ? 1 : 1 - ease((clock - e.out) / 0.25);
    svg = `<g opacity="${o}" stroke="${c}" fill="none" stroke-width="2.5"><path d="M${x0} ${y0}L${ex} ${ey}" stroke-dasharray="9 7" stroke-dashoffset="${-t * 30}"/>${k === 1 ? `<circle cx="${p.x}" cy="${p.y}" r="${r}"/><circle cx="${p.x}" cy="${p.y}" r="${r + 9}" stroke-width="1.2" stroke-dasharray="26 14" transform="rotate(${t * 40} ${p.x} ${p.y})"/>` : ""}</g>`;
  }
  if (html.svg !== svg) { html.svg = svg; lines.innerHTML = svg; }
}
function tick(dt) {
  clock += dt;
  if (flow && !done) {
    for (let n = 0; n < 20; n += 1) { // 같은 순간에 끝난 기다림은 이어서 처리한다
      if (typeof wait === "number") { if (clock < wait) break; } else if (wait && !wait()) break;
      const r = flow.next();
      if (r.done) { flow = null; break; }
      wait = typeof r.value === "number" ? clock + r.value : r.value;
    }
  }
  // 묻는 말이 끝나면 선배 답도 아무 때나 뜬다 (흐름 밖에서 물었을 때)
  if (answer !== null && !flowAsks) { const a = answer; answer = null; hide("voice"); sound.play("glass"); const d = say("선배", a); const t0 = els.senior.t0; setTimeout(() => { if (els.senior?.t0 === t0) hide("senior"); }, (d + 1.5) * 1000); }
  const waiting = gate && !gate.open && typeof wait === "function" && !auto;
  $("next").disabled = !waiting; $("next").textContent = waiting ? gate.label : "다음";
  draw();
}
let flowAsks = true;

/* ---------- 시작 ---------- */

async function begin(isAuto) {
  auto = isAuto; $("start").hidden = true; sound.start();
  await Promise.all(LINES.map(async ([who, text]) => { const d = await sound.length(who, text); if (d) length.set(`${who}|${text}`, d); }));
  or.setSurgery("lap_chole"); or.liveTray(true); or.hands.show(true); sound.enter(true, 72); events.push({ t: clock, bpm: 72 });
  exam = !auto; $("ctl").hidden = auto; $("next").hidden = exam; flow = exam ? test() : story();
}
function ask(q) {
  if (!q.trim() || asking || !flow) return;
  flowAsks = false; score.asks += 1; say("나", q.trim());
  askSenior(q).then(() => { setTimeout(() => { flowAsks = true; }, 400); });
}
// 시험 중: 끌면 둘러보고, 누르면 그 자리에 손을 쓴다
let down = null;
$("view").addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY, e.clientX, e.clientY]; });
addEventListener("pointermove", (e) => { if (!down || !exam) return; or.turn((e.clientX - down[2]) * 0.004, (e.clientY - down[3]) * 0.004); down[2] = e.clientX; down[3] = e.clientY; });
addEventListener("pointerup", (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 7 && click) click(e.clientX, e.clientY); down = null; });
let ledgerOpen = true; // 거즈 장부는 누르면 접고 편다
hud.addEventListener("click", (e) => { if (e.target.closest("[data-ledger]")) ledgerOpen = !ledgerOpen; });
$("go").onclick = () => begin(false); $("auto").onclick = () => begin(true);
$("next").onclick = () => { if (gate) gate.open = true; };
$("ask").onsubmit = (e) => { e.preventDefault(); ask($("q").value); $("q").value = ""; };
document.addEventListener("keydown", (e) => { if (e.code === "Space" && !e.target.matches("input, button")) { e.preventDefault(); $("next").click(); } });
const Listen = window.SpeechRecognition || window.webkitSpeechRecognition;
if (Listen) { $("mic").hidden = false; $("mic").onclick = () => { const r = new Listen(); r.lang = "ko-KR"; $("mic").textContent = "듣는 중"; r.onresult = (e) => ask(e.results[0][0].transcript); r.onend = () => { $("mic").textContent = "말로"; }; r.onerror = r.onend; r.start(); }; }

live = await (await fetch("live.json")).json();
const { createOR } = await import("./or-scene.js");
or = createOR($("view"));
or.onHit((kind, v) => sound.play(kind, v));
window.__or = or;
if (opts.has("rec")) { // 녹화: 밖에서 한 장씩 넘긴다
  or.manual(); or.setQuality(1);
  window.__live = { events, begin: () => begin(true), frame(dt) { or.step(dt); tick(dt); return { done, busy: asking, t: clock, stage }; } };
} else { let last = performance.now(); or.onFrame(() => { const n = performance.now(); tick(Math.min(0.1, (n - last) / 1000)); last = n; }); window.__live = { events, get state() { return { stage, clock, done, els: Object.keys(els), score, waiting: Boolean(click) }; } }; }
