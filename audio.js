"use strict";
// Letter sounds, UI effects and speech. Everything unlocks on the first tap (needed by iPadOS Safari).
const Sound = (() => {
  // c and k share one sound.
  const CLIP = { c: "k" };
  const clipName = l => CLIP[l] || l;
  // Fallback spellings for the device voice. Device voices vary, so built-in clips are the default.
  const CUES = { a: "ah", b: "buh", c: "kuh", d: "duh", e: "eh", f: "fff", g: "guh", h: "huh", i: "ih",
    j: "juh", k: "kuh", l: "ull", m: "mmm", n: "nnn", o: "aw", p: "puh", q: "kwuh", r: "rrr", s: "sss",
    t: "tuh", u: "uh", v: "vvv", w: "wuh", x: "ks", y: "yuh", z: "zzz" };
  let ctx, voice, current, turn = 0;
  const buffers = {};

  function pickVoice() {
    if (!window.speechSynthesis) return;
    const all = speechSynthesis.getVoices().filter(v => v.lang.startsWith("en"));
    voice = ["Samantha", "Karen", "Daniel"].map(n => all.find(v => v.name.startsWith(n))).find(Boolean)
      || all.find(v => v.lang === "en-US") || all[0];
  }
  if (window.speechSynthesis) { pickVoice(); speechSynthesis.addEventListener?.("voiceschanged", pickVoice); }

  async function load(name) {
    if (!buffers[name]) {
      buffers[name] = fetch(`sounds/${name}.mp3`)
        .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(data => new Promise((ok, no) => ctx.decodeAudioData(data, ok, no)))
        .catch(err => { delete buffers[name]; throw err; });
    }
    return buffers[name];
  }

  // Must run synchronously inside a user gesture.
  function unlock() {
    const first = !ctx;
    if (first) {
      try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      const src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, 1, 22050); src.connect(ctx.destination); src.start(0);
      if (window.speechSynthesis) {
        const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u);
      }
    }
    if (ctx.state !== "running") ctx.resume().catch(() => {});
  }

  function say(text, { rate = .75, pitch = 1.15 } = {}) {
    if (!window.speechSynthesis) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US"; if (voice) u.voice = voice;
    u.rate = rate; u.pitch = pitch;
    speechSynthesis.speak(u);
  }

  function stop() {
    turn++;
    try { current?.stop(); } catch {}
    window.speechSynthesis?.cancel();
  }

  // Plays the pure sound. Resolves when it ends, with false if something newer interrupted it.
  async function letter(l, useDeviceVoice) {
    stop();
    const mine = turn;
    if (!useDeviceVoice && ctx) {
      try {
        const buf = await load(clipName(l));
        if (mine !== turn) return false;
        current = ctx.createBufferSource();
        current.buffer = buf; current.connect(ctx.destination); current.start();
        await new Promise(r => setTimeout(r, buf.duration * 1000 + 60));
        return mine === turn;
      } catch {}
    }
    if (mine !== turn) return false;
    say(CUES[l], { rate: .6, pitch: 1.2 });
    await new Promise(r => setTimeout(r, 900));
    return mine === turn;
  }

  function tone(freq, start, length, { type = "sine", gain = .14, to } = {}) {
    if (!ctx) return;
    const t = ctx.currentTime + start, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + .015);
    g.gain.exponentialRampToValueAtTime(.0001, t + length);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + length + .02);
  }
  const pop = () => tone(320, 0, .1, { to: 620, gain: .09 });
  const chime = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .09, .45, { type: "triangle" }));
  function whoosh(length = .25, gain = .07) {
    if (!ctx) return;
    const t = ctx.currentTime, n = Math.floor(ctx.sampleRate * length);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf; f.type = "bandpass"; f.Q.value = .8;
    f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(1800, t + length);
    g.gain.value = gain;
    src.connect(f).connect(g).connect(ctx.destination); src.start(t);
  }
  const preload = letters => ctx && letters.forEach(l => load(clipName(l)).catch(() => {}));

  return { unlock, letter, say, stop, pop, chime, whoosh, preload, clipName };
})();
