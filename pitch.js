// 첫 화면(index.html, SCRUB ASSIST 발표 화면): 옆으로 넘기는 장, 기구 도감 그림, 시뮬레이터 바로 열기, 영상
import { iconSvg } from "./icons.js";

// 기구 도감에 없는 그림은 같은 선 그림 방식으로 여기서 그린다 (모니터, 안경, 로봇 팔)
const M = 'fill="#e3e9e5"';
const EXTRA = {
  sim: `<rect x="22" y="4" width="52" height="26" rx="3" ${M}/><path d="M30 12h20M30 18h30M30 24h12" stroke-width="1.4"/><circle cx="64" cy="12" r="2.4" fill="#2f7d6b" stroke="none"/><path d="M40 36h16M48 30v6"/>`,
  glasses: `<rect x="12" y="11" width="30" height="20" rx="8" ${M}/><rect x="54" y="11" width="30" height="20" rx="8" ${M}/><path d="M42 19q6 -5 12 0M12 17L3 12M84 17l9 -5"/><path d="M60 17h12M60 22h7" stroke="#2f7d6b" stroke-width="1.6"/>`,
  robot: `<rect x="8" y="30" width="26" height="7" rx="2" ${M}/><path d="M21 30V22"/><circle cx="21" cy="20" r="4" ${M}/><path d="M24 17L44 8"/><circle cx="47" cy="7" r="4" ${M}/><path d="M50 9L68 20"/><circle cx="70" cy="21" r="3" ${M}/><path d="M73 20l10 -5M73 23l10 4" stroke-width="2.4"/><path d="M84 15v3M84 27v-3" stroke-width="1.6"/>`,
};
const wrap = (body) =>
  `<svg viewBox="0 0 96 40" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
function paintIcons(root) {
  for (const el of root.querySelectorAll("[data-ico]")) el.innerHTML = iconSvg(el.dataset.ico, "");
  for (const el of root.querySelectorAll("[data-x]")) el.innerHTML = wrap(EXTRA[el.dataset.x]);
}
paintIcons(document);

// ---------- 장 넘기기 ----------
const deck = document.getElementById("deck");
const slides = [...deck.querySelectorAll(".slide")];
const chLinks = [...document.querySelectorAll(".steps a")];
const dots = document.getElementById("dots");
const count = document.getElementById("count");
const prev = document.getElementById("prev");
const next = document.getElementById("next");
let cur = 0;

slides.forEach((_, i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.setAttribute("aria-label", `${i + 1}번째 장`);
  b.addEventListener("click", () => go(i));
  dots.append(b);
});

function fit() {
  const stage = deck.parentElement.getBoundingClientRect();
  const k = Math.min((stage.width - 120) / 1280, (stage.height - 44) / 720);
  deck.style.setProperty("--k", String(Math.max(0.2, k)));
}

function go(i, { push = true } = {}) {
  cur = Math.max(0, Math.min(slides.length - 1, i));
  slides.forEach((s, k) => {
    s.classList.toggle("on", k === cur);
    s.classList.toggle("before", k < cur);
    s.inert = k !== cur; // 안 보이는 장은 키보드 초점도 받지 않게
  });
  const ch = Number(slides[cur].dataset.ch);
  chLinks.forEach((a) => a.classList.toggle("on", Number(a.dataset.ch) === ch));
  [...dots.children].forEach((b, k) => b.classList.toggle("on", k === cur));
  count.textContent = `${cur + 1} / ${slides.length}`;
  prev.disabled = cur === 0;
  next.disabled = cur === slides.length - 1;
  for (const v of document.querySelectorAll("video")) if (!slides[cur].contains(v)) v.pause();
  if (push) history.replaceState(null, "", `#${cur + 1}`);
}

prev.addEventListener("click", () => go(cur - 1));
next.addEventListener("click", () => go(cur + 1));
for (const a of chLinks) {
  a.addEventListener("click", (e) => {
    e.preventDefault();
    go(slides.findIndex((s) => s.dataset.ch === a.dataset.ch));
  });
}
document.querySelector("[data-go]")?.addEventListener("click", (e) => { e.preventDefault(); go(0); });

// 좌우 화살표, PageUp/PageDown, 스페이스, Home/End, 숫자 1~4(구간 첫 장)
window.addEventListener("keydown", (e) => {
  const t = e.target;
  if (t instanceof HTMLElement && (t.closest("input, textarea, select, video") || t.isContentEditable)) return;
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  let to = null;
  if (e.key === "ArrowRight" || e.key === "PageDown" || (e.key === " " && !(t instanceof HTMLButtonElement))) to = cur + 1;
  else if (e.key === "ArrowLeft" || e.key === "PageUp") to = cur - 1;
  else if (e.key === "Home") to = 0;
  else if (e.key === "End") to = slides.length - 1;
  else if (/^[1-4]$/.test(e.key)) to = slides.findIndex((s) => s.dataset.ch === e.key);
  if (to === null) return;
  e.preventDefault();
  go(to);
});
window.addEventListener("resize", fit);
window.addEventListener("hashchange", () => go((Number(location.hash.slice(1)) || 1) - 1, { push: false }));
fit();
go((Number(location.hash.slice(1)) || 1) - 1, { push: false });
// 처음 열 때는 넘기는 움직임 없이 바로 그 장을 보여 준다
setTimeout(() => deck.classList.add("ready"), 60);

// ---------- 시뮬레이터 세 가지를 이 장 안에서 연다 (누를 때만 불러온다) ----------
const liveBox = document.getElementById("liveBox");
const liveEmpty = liveBox.innerHTML;
const liveNew = document.getElementById("liveNew");
const liveClose = document.getElementById("liveClose");
const liveName = document.getElementById("liveName");
function openLive(src, name) {
  liveBox.classList.add("open");
  liveBox.innerHTML = `<iframe src="${src}" title="${name}" allow="autoplay; microphone"></iframe>`;
  liveName.textContent = name;
  liveNew.href = src;
  liveNew.hidden = liveClose.hidden = false;
  for (const b of document.querySelectorAll(".row-head [data-live]")) b.classList.toggle("ghost", b.dataset.live !== src);
}
function closeLive() {
  liveBox.classList.remove("open");
  liveBox.innerHTML = liveEmpty;
  paintIcons(liveBox);
  liveName.textContent = "";
  liveNew.hidden = liveClose.hidden = true;
  for (const b of document.querySelectorAll(".row-head [data-live]")) b.classList.add("ghost");
}
document.getElementById("simSlide").addEventListener("click", (e) => {
  const b = e.target.closest("[data-live]");
  if (b) openLive(b.dataset.live, b.dataset.name);
});
liveClose.addEventListener("click", closeLive);
// 위쪽 "시뮬레이터" 버튼: 직접 해 보기 장으로 간다
document.getElementById("simBtn").addEventListener("click", (e) => {
  e.preventDefault();
  go(slides.findIndex((s) => s.id === "simSlide"));
});

// ---------- 영상 ----------
// 보통의 웹 서버(정적 호스팅 포함)에서는 영상을 그대로 튼다.
// 이 저장소의 작은 서버(server.js)는 부분 요청을 받지 않아 재생 위치를 옮길 수 없으므로,
// 그때만 파일을 통째로 받아 video/mp4로 다시 건넨다 (서버는 고치지 않는다).
async function needsWholeFile(url) {
  try {
    const res = await fetch(url, { headers: { Range: "bytes=0-1" } });
    const ok = res.status === 206 && (res.headers.get("content-type") || "").startsWith("video/");
    res.body?.cancel().catch(() => {});
    return !ok;
  } catch {
    return false; // 알 수 없으면 그대로 튼다
  }
}
for (const v of document.querySelectorAll("video")) {
  const url = v.getAttribute("src");
  const msg = v.parentElement.querySelector(".vid-msg");
  v.addEventListener("error", () => { if (!v.src.startsWith("blob:") && msg) setTimeout(() => { if (v.error) msg.hidden = false; }, 6000); });
  v.addEventListener("play", () => {
    for (const o of document.querySelectorAll("video")) if (o !== v) o.pause();
  });
  needsWholeFile(url).then((whole) => {
    if (!whole) return;
    return fetch(url)
      .then((res) => { if (!res.ok) throw new Error(String(res.status)); return res.arrayBuffer(); })
      .then((buf) => {
        const at = v.currentTime, playing = !v.paused;
        v.src = URL.createObjectURL(new Blob([buf], { type: "video/mp4" }));
        v.load();
        if (msg) msg.hidden = true;
        if (at) v.currentTime = at;
        if (playing) v.play().catch(() => {});
      })
      .catch(() => { if (msg) msg.hidden = false; });
  });
}
