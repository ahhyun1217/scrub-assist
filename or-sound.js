// 수술실 소리. 방 소음, 심박음, 기구 소리는 코드로 만들고(파일 없음), 대사는 /api/voice의 AI 목소리를 쓴다.

export function makeSound() {
  let ctx = null, room, fx, voiceBus, on = true, beat = null, rate = 72, talking = null, turn = 0;
  const clips = new Map();

  function start() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const master = ctx.createGain(); master.connect(ctx.destination);
    room = ctx.createGain(); room.gain.value = 0; room.connect(master);
    fx = ctx.createGain(); fx.gain.value = 0.5; fx.connect(master);
    voiceBus = ctx.createGain(); voiceBus.gain.value = 1; voiceBus.connect(master);
    // 환풍기 같은 낮은 바람 소리
    const n = ctx.createBufferSource(); n.buffer = noise(3); n.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 320;
    const g = ctx.createGain(); g.gain.value = 0.1; n.connect(lp).connect(g).connect(room); n.start();
  }
  function noise(sec) {
    const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function tone(freq, { at = 0, len = 0.1, vol = 0.2, type = "sine", to = fx, slide } = {}) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(to); o.start(t); o.stop(t + len + 0.02);
  }
  const FX = {
    // 금속은 서로 안 맞는 높은 음 몇 개를 겹친 것
    metal: (v = 1) => [2150, 3470, 5230, 7110].forEach((f, i) => tone(f * (0.97 + Math.random() * 0.06), { len: 0.22 - i * 0.035, vol: (0.1 * v) / (i + 1) })),
    needle: (v = 1) => tone(5900 + Math.random() * 400, { len: 0.07, vol: 0.02 + 0.08 * v }),
    soft: () => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise(0.16); f.type = "bandpass"; f.frequency.value = 900; g.gain.value = 0.12; s.connect(f).connect(g).connect(fx); s.start(); },
    good: () => { tone(660, { len: 0.16, vol: 0.1 }); tone(990, { at: 0.1, len: 0.24, vol: 0.1 }); },
    bad: () => tone(230, { len: 0.28, vol: 0.14, slide: 170 }),
    alert: () => [0, 0.2, 0.4].forEach((at) => tone(880, { at, len: 0.14, vol: 0.1, type: "triangle" })),
    glass: () => tone(1320, { len: 0.12, vol: 0.05 }), // 안경에 글이 뜰 때
  };
  const play = (name, v) => { if (ctx && on && FX[name]) FX[name](v); };

  const duck = (v) => room && room.gain.setTargetAtTime(v, ctx.currentTime, 0.15);
  // 수술실 안에 있을 때만 심박음과 바람 소리가 난다
  function enter(inside, bpm = 72) {
    if (!ctx) return;
    rate = bpm;
    duck(inside && on ? 1 : 0);
    if (!inside) { clearTimeout(beat); beat = null; stop(); return; }
    if (!beat) (function tick() { if (on && !document.hidden) tone(960, { len: 0.085, vol: talking ? 0.018 : 0.05, to: room }); beat = setTimeout(tick, 60000 / rate); })();
  }

  function clip(who, text) {
    const id = `${who}|${text}`;
    if (!clips.has(id)) {
      if (clips.size > 40) clips.delete(clips.keys().next().value);
      clips.set(id, fetch("/api/voice", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ who, text }) })
        .then((r) => (r.status === 200 ? r.arrayBuffer() : null)).catch(() => null));
    }
    return clips.get(id);
  }
  function stop() { turn += 1; try { talking?.stop(); } catch { /* 이미 끝남 */ } talking = null; }
  // 대사를 들려준다. 목소리를 못 만들면 false. ear: 귀에 꽂은 안경 스피커 소리(선배), pan: 말하는 사람의 방향
  async function say(who, text, { pan = 0, ear = false } = {}) {
    if (!ctx || !on) return true;
    stop();
    const mine = turn, raw = await clip(who, text);
    if (mine !== turn || !on) return true;
    if (!raw) return false;
    let buf; try { buf = await ctx.decodeAudioData(raw.slice(0)); } catch { return false; }
    if (mine !== turn) return true;
    const s = ctx.createBufferSource(), p = ctx.createStereoPanner(), f = ctx.createBiquadFilter();
    s.buffer = buf; p.pan.value = Math.max(-0.8, Math.min(0.8, pan));
    // 선배는 안경 스피커처럼 가볍게, 나머지는 마스크 너머처럼 살짝 먹먹하게
    f.type = ear ? "highpass" : "lowpass"; f.frequency.value = ear ? 240 : 5200;
    s.connect(f).connect(p).connect(voiceBus); s.start();
    talking = s; duck(0.45);
    s.onended = () => { if (talking === s) { talking = null; duck(on ? 1 : 0); } };
    return true;
  }
  return {
    start, play, enter, say, stop,
    // 대사의 길이(초). 목소리를 못 만들면 null
    async length(who, text) {
      const raw = await clip(who, text); if (!raw) return null;
      try { const C = window.OfflineAudioContext; return (await new C(1, 1, 24000).decodeAudioData(raw.slice(0))).duration; } catch { return null; }
    },
    ready: (who, text) => { if (on) clip(who, text); }, // 다음 대사를 미리 만들어 둔다
    set(v) { on = v; if (!ctx) return; if (!v) stop(); duck(v && beat ? 1 : 0); },
    get state() { return { ctx: ctx?.state ?? null, on, talking: Boolean(talking), beat: Boolean(beat), clips: clips.size }; },
  };
}
