"use strict";
const ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");
const WORDS = { a: ["apple","🍎"], b: ["ball","⚽"], c: ["cat","🐱"], d: ["dog","🐶"], e: ["egg","🥚"], f: ["fish","🐟"],
  g: ["goat","🐐"], h: ["hat","🎩"], i: ["igloo","❄️"], j: ["juice","🧃"], k: ["kite","🪁"], l: ["lion","🦁"], m: ["moon","🌙"],
  n: ["nest","🪺"], o: ["octopus","🐙"], p: ["pig","🐷"], q: ["queen","👑"], r: ["rabbit","🐰"], s: ["sun","☀️"], t: ["tree","🌳"],
  u: ["umbrella","☂️"], v: ["van","🚐"], w: ["web","🕸️"], x: ["box","📦"], y: ["yo-yo","🪀"], z: ["zebra","🦓"] };
const PRESETS = [["Set 1: s a t p i n", "satpin"], ["Set 2: m d g o c k", "mdgock"], ["Set 3: e u r h b f l", "eurhbfl"],
  ["Set 4: j v w x y z q", "jvwxyzq"], ["Sets 1 + 2", "satpinmdgock"], ["All letters", ALPHABET.join("")]];
const KEY = "phonics-pals-settings";
const DEFAULTS = { letters: "satpin".split(""), letterCase: "lower", choices: 3, pairs: 4, words: true, deviceVoice: false };
const MIN_LETTERS = 3;

function loadSettings() {
  try {
    const s = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
    s.letters = ALPHABET.filter(l => Array.isArray(s.letters) && s.letters.includes(l));
    if (s.letters.length < MIN_LETTERS) s.letters = [...DEFAULTS.letters];
    return s;
  } catch { return { ...DEFAULTS }; }
}
let settings = loadSettings();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch {} };

const $ = s => document.querySelector(s);
const screen = $("#screen"), modal = $("#modal");
let view = "home", timers = [];
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
const show = l => settings.letterCase === "upper" ? l.toUpperCase() : settings.letterCase === "both" ? l.toUpperCase() + l : l;
const sound = l => Sound.letter(l, settings.deviceVoice);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  Object.assign(e, props);
  e.append(...kids.filter(k => k != null && k !== false));
  return e;
}
function animate(node, cls) { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); }

// Largest tile size that fits `count` tiles in the given area without scrolling.
function fit(grid, count, reserve = 0, max = 210) {
  const w = screen.clientWidth - 40, h = screen.clientHeight - 40 - reserve, gap = 18;
  let best = { size: 0, cols: 1 };
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    const size = Math.min((w - gap * (cols - 1)) / cols, (h - gap * (rows - 1)) / rows - 4, max);
    if (size > best.size) best = { size, cols };
  }
  grid.style.setProperty("--cols", best.cols);
  grid.style.setProperty("--size", `${Math.floor(Math.max(best.size, 64))}px`);
}

function go(name) {
  timers.forEach(clearTimeout); timers = [];
  Sound.stop();
  view = name;
  screen.replaceChildren();
  $("#home").hidden = name === "home";
  $("#gear").hidden = name !== "home";
  $("#title").textContent = { home: "Phonics Pals", board: "Sound Board", memory: "Memory", find: "Find the Sound" }[name];
  ({ home, board, memory, find })[name]();
}

function home() {
  const item = (name, icon, label, color) => el("button", { className: color, onclick: () => { Sound.pop(); go(name); } },
    el("span", { textContent: icon }), label);
  screen.append(el("div", { className: "menu" },
    item("board", "🔤", "Sound Board", "c3"), item("memory", "🃏", "Memory", "c1"), item("find", "👂", "Find the Sound", "c2")));
}

function board() {
  const caption = el("p", { className: "hint", textContent: "Tap a letter" });
  const grid = el("div", { className: "grid" });
  settings.letters.forEach((l, i) => {
    const b = el("button", { className: `tile c${i % 4}${settings.letterCase === "both" ? " both" : ""}`, textContent: show(l) });
    b.dataset.letter = l;
    b.onclick = async () => {
      animate(b, "bounce"); Sound.pop();
      const [word, pic] = WORDS[l];
      caption.textContent = settings.words ? `${pic} ${word}` : "";
      if (await sound(l) && settings.words && view === "board") later(() => Sound.say(word), 200);
    };
    grid.append(b);
  });
  screen.append(grid, caption);
  fit(grid, settings.letters.length, 60);
}

function pairOptions() {
  const n = settings.letters.length;
  const opts = [4, 6, 8].filter(p => p <= n);
  return opts.length ? opts : [n];
}

function memory() {
  const opts = pairOptions();
  const pairs = opts.includes(settings.pairs) ? settings.pairs : opts.filter(p => p <= settings.pairs).pop() || opts[0];
  const chips = el("div", { className: "chips" }, ...opts.map(p => el("button", {
    className: `chip${p === pairs ? " on" : ""}`, textContent: `${p} pairs`,
    onclick: () => { settings.pairs = p; save(); Sound.pop(); go("memory"); } })));
  const letters = shuffle([...settings.letters]).slice(0, pairs);
  const grid = el("div", { className: "grid" });
  let open = [], busy = false, found = 0;
  shuffle([...letters, ...letters]).forEach((l, i) => {
    const card = el("button", { className: `card${settings.letterCase === "both" ? " both" : ""}`, ariaLabel: `Hidden card ${i + 1}` },
      el("span", { className: "inner" },
        el("span", { className: "face back", textContent: "★" }),
        el("span", { className: `face front c${letters.indexOf(l) % 4}`, textContent: show(l) })));
    card.dataset.letter = l;
    card.onclick = async () => {
      if (busy || card.classList.contains("open")) return;
      card.classList.add("open"); card.ariaLabel = show(l);
      Sound.whoosh(.18, .05);
      open.push(card);
      const playing = sound(l);
      if (open.length < 2) return;
      busy = true;
      const [a, b] = open; open = [];
      await playing;
      if (view !== "memory" || !card.isConnected) return;
      if (a.dataset.letter === b.dataset.letter) {
        [a, b].forEach(c => { c.classList.add("matched"); animate(c, "bounce"); });
        Sound.chime(); celebrate(b);
        busy = false;
        if (++found === pairs) later(() => { Sound.chime(); celebrate(); Sound.say("You did it!", { pitch: 1.3 });
          chips.append(el("button", { className: "chip on", textContent: "Play again ▶", onclick: () => go("memory") })); }, 700);
      } else {
        later(() => { Sound.whoosh(.35); [a, b].forEach((c, n) => { c.classList.remove("open"); c.ariaLabel = `Hidden card ${n + 1}`; }); busy = false; }, 900);
      }
    };
    grid.append(card);
  });
  screen.append(chips, grid);
  fit(grid, pairs * 2, chips.offsetHeight + 20, 190);
}

let lastTarget;
function find() {
  const speaker = el("button", { className: "speaker", textContent: "🔊", ariaLabel: "Replay sound" });
  const grid = el("div", { className: "grid" });
  const hint = el("p", { className: "hint", textContent: "Which letter makes this sound?" });
  screen.append(speaker, hint, grid);

  function round() {
    const pool = settings.letters.filter(l => Sound.clipName(l) !== lastTarget);
    const target = shuffle([...pool])[0];
    lastTarget = Sound.clipName(target);
    const options = [target];
    for (const l of shuffle([...settings.letters])) {
      // Never offer two letters that sound the same (c and k).
      if (options.length < settings.choices && !options.some(o => Sound.clipName(o) === Sound.clipName(l))) options.push(l);
    }
    let done = false;
    speaker.onclick = () => { animate(speaker, "bounce"); sound(target); };
    grid.dataset.target = target;
    grid.replaceChildren(...shuffle(options).map((l, i) => {
      const b = el("button", { className: `tile c${i % 4}${settings.letterCase === "both" ? " both" : ""}`, textContent: show(l) });
      b.dataset.letter = l;
      b.onclick = () => {
        if (done) return;
        if (l === target) {
          done = true;
          animate(b, "bounce"); Sound.chime(); celebrate(b);
          hint.textContent = `${WORDS[l][1]} Yes! ${show(l)} is in ${WORDS[l][0]}`;
          later(() => { if (settings.words) Sound.say(WORDS[l][0]); }, 600);
          later(() => { hint.textContent = "Which letter makes this sound?"; round(); }, 2400);
        } else {
          animate(b, "wiggle"); Sound.pop();
          Sound.stop();
          clearTimeout(b.replay); b.replay = setTimeout(() => { if (view === "find" && !done && b.isConnected) sound(target); }, 500);
          timers.push(b.replay);
        }
      };
      return b;
    }));
    fit(grid, options.length, speaker.offsetHeight + 90);
    later(() => sound(target), 450);
  }
  round();
}

// ---- Celebration: confetti and floating stars ----
const fx = $("#fx"), g = fx.getContext("2d");
let bits = [], raf = 0;
function celebrate(from) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  fx.width = innerWidth; fx.height = innerHeight;
  const r = from?.getBoundingClientRect();
  const x = r ? r.x + r.width / 2 : innerWidth / 2, y = r ? r.y + r.height / 2 : innerHeight / 2;
  const colors = ["#ff8a75", "#ffd23f", "#2563c9", "#4cc16a", "#9fd3ff"];
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * Math.PI * 2, v = 3 + Math.random() * 8, star = i % 9 === 0;
    bits.push({ x, y, vx: Math.cos(a) * v, vy: star ? -2 - Math.random() * 3 : Math.sin(a) * v - 4, star,
      c: colors[i % colors.length], life: 70 + Math.random() * 40, spin: Math.random() * 6 });
  }
  if (!raf) raf = requestAnimationFrame(draw);
}
function draw() {
  g.clearRect(0, 0, fx.width, fx.height);
  bits = bits.filter(b => b.life-- > 0);
  for (const b of bits) {
    b.x += b.vx; b.y += b.vy; b.vx *= .97; b.vy = b.star ? b.vy : b.vy * .97 + .28; b.spin += .12;
    g.save(); g.translate(b.x, b.y); g.globalAlpha = Math.min(1, b.life / 30); g.fillStyle = b.c;
    if (b.star) { g.font = "36px sans-serif"; g.fillText("⭐", -18, 12); }
    else { g.rotate(b.spin); g.fillRect(-5, -8, 10, 16 * Math.abs(Math.cos(b.spin))); }
    g.restore();
  }
  raf = bits.length ? requestAnimationFrame(draw) : 0;
}

// ---- Parent gate and settings ----
function closeModal() { modal.hidden = true; modal.replaceChildren(); go("home"); }

function gate() {
  Sound.stop();
  const a = 4 + (Math.random() * 6 | 0), b = 5 + (Math.random() * 5 | 0);
  let typed = "";
  const answer = el("div", { className: "answer" });
  const press = k => {
    if (k === "⌫") typed = typed.slice(0, -1);
    else if (k === "OK") { if (Number(typed) === a + b) return openSettings(); typed = ""; }
    else if (typed.length < 2) typed += k;
    answer.textContent = typed;
  };
  modal.replaceChildren(el("div", { className: "panel gate" },
    el("h2", { textContent: "Grown-ups only" }), el("p", { className: "hint", textContent: `${a} + ${b} = ?` }), answer,
    el("div", { className: "keys" }, ..."123456789⌫0".split("").concat("OK").map(k => el("button", { textContent: k, onclick: () => press(k) }))),
    el("button", { className: "chip", textContent: "Back", onclick: closeModal })));
  modal.hidden = false;
}

function openSettings() {
  const scroll = modal.querySelector(".panel:not(.gate)")?.scrollTop || 0;
  const chip = (label, on, fn, extra = {}) => el("button", { className: `chip${on ? " on" : ""}`, textContent: label, ariaPressed: String(on),
    onclick: () => { fn(); save(); openSettings(); }, ...extra });
  const section = (title, ...kids) => el("section", {}, el("h3", { textContent: title }), el("div", { className: "chips" }, ...kids));
  const note = el("p", { textContent: `Keep at least ${MIN_LETTERS} letters on.` });
  const panel = el("div", { className: "panel" },
    el("h2", { textContent: "Settings" }),
    section("Quick sets", ...PRESETS.map(([label, set]) => chip(label,
      settings.letters.length === set.length && [...set].every(l => settings.letters.includes(l)),
      () => { settings.letters = ALPHABET.filter(l => set.includes(l)); }))),
    section("Letters", ...ALPHABET.map(l => chip(show(l), settings.letters.includes(l), () => {
      const on = settings.letters.includes(l);
      if (on && settings.letters.length <= MIN_LETTERS) return;
      settings.letters = ALPHABET.filter(x => x === l ? !on : settings.letters.includes(x));
    }))),
    note,
    section("Letter case", ...[["lower", "abc"], ["upper", "ABC"], ["both", "Aa"]].map(([v, label]) =>
      chip(label, settings.letterCase === v, () => { settings.letterCase = v; }))),
    section("Choices in Find the Sound", ...[3, 4].map(n => chip(String(n), settings.choices === n, () => { settings.choices = n; }))),
    section("Example words (\"sun\")", chip("On", settings.words, () => { settings.words = true; }),
      chip("Off", !settings.words, () => { settings.words = false; })),
    section("Letter sound voice", chip("Built-in (recommended)", !settings.deviceVoice, () => { settings.deviceVoice = false; }),
      chip("This device's voice", settings.deviceVoice, () => { settings.deviceVoice = true; })),
    section("Sound check: tap to hear each active letter", ...settings.letters.map(l =>
      el("button", { className: "chip", textContent: `▶ ${show(l)}`, onclick: () => sound(l) }))),
    el("button", { className: "chip on", textContent: "Done", onclick: () => { Sound.preload(settings.letters); closeModal(); } }));
  modal.replaceChildren(panel);
  modal.hidden = false;
  panel.scrollTop = scroll;
}

// ---- Start-up ----
document.addEventListener("pointerdown", () => Sound.unlock(), true);
document.addEventListener("touchend", () => Sound.unlock(), true);
document.addEventListener("visibilitychange", () => { if (document.hidden) Sound.stop(); });
["gesturestart", "dblclick", "contextmenu", "selectstart", "dragstart"].forEach(t => document.addEventListener(t, e => e.preventDefault()));
document.addEventListener("touchmove", e => { if (!e.target.closest(".panel, #screen")) e.preventDefault(); }, { passive: false });
$("#go").onclick = () => { Sound.unlock(); Sound.preload(settings.letters); Sound.chime(); $("#start").remove(); };
$("#home").onclick = () => { Sound.pop(); go("home"); };
$("#gear").onclick = gate;
let resizing;
addEventListener("resize", () => {
  clearTimeout(resizing);
  resizing = setTimeout(() => {
    // Re-fit tiles without restarting the current game.
    const grid = screen.querySelector(".grid");
    if (!grid) return;
    const others = [...screen.children].filter(c => c !== grid).reduce((n, c) => n + c.offsetHeight + 18, 0);
    fit(grid, grid.children.length, others, view === "memory" ? 190 : 210);
  }, 150);
});
go("home");
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
