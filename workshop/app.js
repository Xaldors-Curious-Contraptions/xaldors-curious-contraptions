/* Handheld Autoplay Workshop — standalone edition.
   No server, no account: ROMs, notes, save states and layouts live in
   this browser's IndexedDB / localStorage. The emulator (EmulatorJS)
   is self-hosted in ./ejs/ and pointed at with EJS_pathtodata — no CDN,
   no giant inlined bundle. */
"use strict";

/* ============================== data ============================== */

const SYSTEMS = {
  gb:  { label: "Game Boy",         short: "GB",   core: "gb",  exts: [".gb"],        buttons: ["up","down","left","right","a","b","start","select"] },
  gbc: { label: "Game Boy Color",   short: "GBC",  core: "gb",  exts: [".gbc"],       buttons: ["up","down","left","right","a","b","start","select"] },
  gba: { label: "Game Boy Advance", short: "GBA",  core: "gba", exts: [".gba"],       buttons: ["up","down","left","right","a","b","l","r","start","select"] },
  gg:  { label: "Game Gear",        short: "GG",   core: null,  exts: [".gg"],        buttons: ["up","down","left","right","a","b","start"] },
  sms: { label: "Master System",    short: "SMS",  core: null,  exts: [".sms"],       buttons: ["up","down","left","right","a","b","start","select"] },
  lynx:{ label: "Atari Lynx",       short: "LYNX", core: null,  exts: [".lnx"],       buttons: ["up","down","left","right","a","b","l","r","start","select"] },
  ws:  { label: "WonderSwan",       short: "WS",   core: null,  exts: [".ws",".wsc"], buttons: ["up","down","left","right","a","b","start","select"] },
  ngp: { label: "Neo Geo Pocket",   short: "NGP",  core: null,  exts: [".ngp",".ngc"],buttons: ["up","down","left","right","a","b","start"] },
  nds: { label: "Nintendo DS",      short: "NDS",  core: null,  exts: [".nds"],       buttons: ["up","down","left","right","a","b","l","r","start","select"] },
};
const SYSTEM_ORDER = Object.keys(SYSTEMS);
const ACCEPT_ATTR = SYSTEM_ORDER.flatMap((id) => SYSTEMS[id].exts).join(",");
function systemOf(rom) { return SYSTEMS[rom.system] || SYSTEMS.gb; }
function detectSystem(fileName) {
  const lower = fileName.toLowerCase();
  for (const id of SYSTEM_ORDER) if (SYSTEMS[id].exts.some((e) => lower.endsWith(e))) return id;
  return null;
}

const KEYMAP = {
  up:    { key: "ArrowUp",    code: "ArrowUp",   keyCode: 38 },
  down:  { key: "ArrowDown",  code: "ArrowDown", keyCode: 40 },
  left:  { key: "ArrowLeft",  code: "ArrowLeft", keyCode: 37 },
  right: { key: "ArrowRight", code: "ArrowRight",keyCode: 39 },
  a:     { key: "x",          code: "KeyX",      keyCode: 88 },
  b:     { key: "z",          code: "KeyZ",      keyCode: 90 },
  l:     { key: "q",          code: "KeyQ",      keyCode: 81 },
  r:     { key: "w",          code: "KeyW",      keyCode: 87 },
  start: { key: "Enter",      code: "Enter",     keyCode: 13 },
  select:{ key: "Shift",      code: "ShiftLeft", keyCode: 16 },
};

/* Scripted driver programs — a watch-mode input program, not a
   playthrough bot. Steps whose button the loaded system lacks are
   skipped automatically. */
const PROGRAMS = {
  dialogue: {
    label: "Advance dialogue",
    steps: [
      { btn: "start", hold: 150, wait: 1100, label: "START — get into the game" },
      { btn: "a", hold: 150, wait: 1300, label: "A — advance dialogue / confirm" },
      { btn: "a", hold: 150, wait: 1300, label: "A — advance dialogue / confirm" },
      { btn: "a", hold: 150, wait: 1500, label: "A — advance dialogue / confirm" },
      { btn: "down", hold: 150, wait: 600, label: "DOWN — move a menu cursor" },
      { btn: "a", hold: 150, wait: 1300, label: "A — confirm the highlighted choice" },
      { btn: "a", hold: 150, wait: 1300, label: "A — advance dialogue / confirm" },
      { btn: "b", hold: 150, wait: 1000, label: "B — back out / close a box" },
      { btn: "a", hold: 150, wait: 1300, label: "A — advance dialogue / confirm" },
    ],
  },
  wander: {
    label: "Wander / explore",
    steps: [
      { btn: "start", hold: 150, wait: 1100, label: "START — get into the game" },
      { btn: "right", hold: 950, wait: 350, label: "RIGHT — walk right" },
      { btn: "a", hold: 150, wait: 750, label: "A — check / talk to what's there" },
      { btn: "up", hold: 800, wait: 350, label: "UP — walk up" },
      { btn: "a", hold: 150, wait: 750, label: "A — check / talk to what's there" },
      { btn: "left", hold: 950, wait: 350, label: "LEFT — walk left" },
      { btn: "down", hold: 800, wait: 350, label: "DOWN — walk down" },
      { btn: "l", hold: 170, wait: 550, label: "L — shoulder button" },
      { btn: "r", hold: 170, wait: 550, label: "R — shoulder button" },
      { btn: "b", hold: 150, wait: 850, label: "B — back out" },
      { btn: "right", hold: 600, wait: 350, label: "RIGHT — keep moving" },
    ],
  },
};

/* ==================== fly-brain-inspired driver ====================
   An OPTIONAL third driver mode, off by default. This is NOT the
   owner's research simulator and it does not understand or play the
   game: it is a small stochastic input generator in the spirit of the
   Fly Brain Simulator's input engine — a handful of named "pools"
   (approach, retreat, turn, probe, groom, startle) whose drives drift
   with a slow stimulus gradient, compete winner-take-all with noise,
   and go refractory after firing. Whichever pool wins presses its
   button (or, for groom, presses nothing and just pauses). It exists
   purely as a watch-mode novelty: the patterns look fly-ish, the fly
   is not in there. It costs nothing while another mode is selected —
   the generator only runs when Fly Brain mode is driving. */
const FlyBrain = {
  pools: [
    { name: "approach", btn: "up",    base: 0.55, hold: [500, 1000] },
    { name: "wander-left", btn: "left", base: 0.4, hold: [450, 950] },
    { name: "wander-right", btn: "right", base: 0.4, hold: [450, 950] },
    { name: "retreat", btn: "down",   base: 0.3,  hold: [400, 800] },
    { name: "probe", btn: "a",        base: 0.5,  hold: [120, 200] },
    { name: "startle", btn: "b",      base: 0.16, hold: [120, 180] },
    { name: "shoulder-l", btn: "l",   base: 0.1,  hold: [140, 220] },
    { name: "shoulder-r", btn: "r",   base: 0.1,  hold: [140, 220] },
    { name: "startle-start", btn: "start", base: 0.05, hold: [120, 180] },
    { name: "groom", btn: null,       base: 0.28, hold: [0, 0] },
  ],
  state: null,
  reset() {
    this.state = {
      t: 0,
      gradient: Math.random() * Math.PI * 2,
      refractory: new Map(),
      lastBtn: null,
    };
  },
  next(buttons) {
    if (!this.state) this.reset();
    const s = this.state;
    s.t += 1;
    // The "stimulus gradient" drifts slowly, like an odor plume
    // wandering past — it biases approach vs retreat over time.
    s.gradient += (Math.random() - 0.5) * 0.35;
    const approachBias = Math.sin(s.gradient) * 0.25;
    let best = null, bestScore = -Infinity;
    for (const pool of this.pools) {
      if (pool.btn && !buttons.includes(pool.btn)) continue;
      let drive = pool.base + (Math.random() - 0.5) * 0.35;
      if (pool.name === "approach") drive += approachBias;
      if (pool.name === "retreat") drive -= approachBias;
      const refrUntil = s.refractory.get(pool.name) || 0;
      if (s.t < refrUntil) drive -= 0.55;           // just fired: refractory dip
      if (pool.btn && pool.btn === s.lastBtn) drive -= 0.18; // mild satiation
      if (drive > bestScore) { bestScore = drive; best = pool; }
    }
    s.refractory.set(best.name, s.t + 3 + Math.floor(Math.random() * 3));
    s.lastBtn = best.btn;
    const hold = best.btn
      ? Math.round(best.hold[0] + Math.random() * (best.hold[1] - best.hold[0]))
      : 0;
    const wait = best.btn
      ? 300 + Math.round(Math.random() * 500)
      : 700 + Math.round(Math.random() * 1100); // grooming pause
    return {
      btn: best.btn,
      hold,
      wait,
      label: best.btn
        ? `Fly brain · ${best.name} pool fired — ${best.btn.toUpperCase()}`
        : "Fly brain · groom pool fired — a pause, no button",
    };
  },
};

/* ============================ storage ============================ */

const DB_NAME = "handheld-autoplay-workshop-standalone";
let dbPromise = null;
function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        d.createObjectStore("roms", { keyPath: "id", autoIncrement: true });
        d.createObjectStore("notes", { keyPath: "id", autoIncrement: true });
        d.createObjectStore("states", { keyPath: "id", autoIncrement: true });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}
async function storeAll(store) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const out = [];
    const cur = d.transaction(store, "readonly").objectStore(store).openCursor();
    cur.onsuccess = () => {
      const c = cur.result;
      if (c) { out.push(c.value); c.continue(); } else resolve(out);
    };
    cur.onerror = () => reject(cur.error);
  });
}
async function storePut(store, value) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(store, "readwrite");
    const rq = tx.objectStore(store).put(value);
    rq.onsuccess = () => resolve(rq.result);
    rq.onerror = () => reject(rq.error);
  });
}
async function storeDelete(store, id) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(store, "readwrite");
    tx.objectStore(store).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/* ============================ helpers ============================ */

const $ = (sel) => document.querySelector(sel);
function formatBytes(n) {
  if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + " MB";
  if (n >= 1024) return Math.round(n / 1024) + " KB";
  return n + " B";
}
function formatStamp(iso) {
  return new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* ========================= app state ============================= */

let roms = [];        // metadata + blob
let notes = [];
let states = [];      // save states, newest first
let selectedId = null;
let stageBooted = false;
let loadNonce = 0;
let gameObjectUrl = null;

function selectedRom() { return roms.find((r) => r.id === selectedId) || roms[0] || null; }
function coreReady() { const r = selectedRom(); return !!r && !!systemOf(r).core; }

/* ====================== emulator stage =========================== */

/* Mirrors EmulatorJS's built-in defaultControllers shape exactly —
   all four players — because a partial map crashes setupKeys(). */
const EJS_CONTROLS = {
  0: {
    0: { value: "z", value2: "BUTTON_1" }, 1: { value: "s", value2: "BUTTON_4" },
    2: { value: "shift", value2: "SELECT" }, 3: { value: "enter", value2: "START" },
    4: { value: "up arrow", value2: "DPAD_UP" }, 5: { value: "down arrow", value2: "DPAD_DOWN" },
    6: { value: "left arrow", value2: "DPAD_LEFT" }, 7: { value: "right arrow", value2: "DPAD_RIGHT" },
    8: { value: "x", value2: "BUTTON_2" }, 9: { value: "a", value2: "BUTTON_3" },
    10: { value: "q", value2: "LEFT_TOP_SHOULDER" }, 11: { value: "w", value2: "RIGHT_TOP_SHOULDER" },
    12: { value: "tab", value2: "LEFT_BOTTOM_SHOULDER" }, 13: { value: "r", value2: "RIGHT_BOTTOM_SHOULDER" },
    14: { value: "", value2: "LEFT_STICK" }, 15: { value: "", value2: "RIGHT_STICK" },
    16: { value: "h", value2: "LEFT_STICK_X:+1" }, 17: { value: "f", value2: "LEFT_STICK_X:-1" },
    18: { value: "g", value2: "LEFT_STICK_Y:+1" }, 19: { value: "t", value2: "LEFT_STICK_Y:-1" },
    20: { value: "l", value2: "RIGHT_STICK_X:+1" }, 21: { value: "j", value2: "RIGHT_STICK_X:-1" },
    22: { value: "k", value2: "RIGHT_STICK_Y:+1" }, 23: { value: "i", value2: "RIGHT_STICK_Y:-1" },
    24: { value: "1" }, 25: { value: "2" }, 26: { value: "3" }, 27: {}, 28: {}, 29: {},
  },
  1: {}, 2: {}, 3: {},
};

function emulatorHtml(core, gameUrl, gameName) {
  return [
    "<!doctype html><html><head><meta charset='utf-8'>",
    "<style>html,body{margin:0;padding:0;background:#000;height:100%;overflow:hidden}#game{width:100%;height:100%}</style>",
    "</head><body><div id='game'></div><script>",
    'window.EJS_player = "#game";',
    "window.EJS_core = " + JSON.stringify(core) + ";",
    "window.EJS_gameUrl = " + JSON.stringify(gameUrl) + ";",
    "window.EJS_gameName = " + JSON.stringify(gameName) + ";",
    // Self-hosted: the data folder sits next to this page.
    'window.EJS_pathtodata = "ejs/";',
    "window.EJS_startOnLoaded = true;",
    "window.EJS_threads = false;",
    "window.EJS_disableDatabases = true;",
    "window.EJS_defaultControls = " + JSON.stringify(EJS_CONTROLS) + ";",
    'window.EJS_onGameStart = function () { parent.postMessage({ type: "ejs-game-started" }, "*"); };',
    'window.EJS_onSaveState = function (e) { try { var st = e && e.state; if (!st || !st.byteLength) return; var buf = st.buffer.slice(st.byteOffset, st.byteOffset + st.byteLength); parent.postMessage({ type: "ejs-save-state-push", size: st.byteLength, state: buf }, "*", [buf]); } catch (err) { parent.postMessage({ type: "ejs-error", message: "Save state forward failed: " + String((err && err.message) || err) }, "*"); } };',
    'window.EJS_onLoadState = function () { parent.postMessage({ type: "ejs-load-state-request" }, "*"); };',
    'window.addEventListener("message", function (e) {',
    '  var d = e.data; if (!d || typeof d.type !== "string") return;',
    '  if (d.type === "ejs-request-save-state") {',
    '    var replyErr = function (msg) { parent.postMessage({ type: "ejs-save-state-error", requestId: d.requestId, message: msg }, "*"); };',
    "    try {",
    "      var emu = window.EJS_emulator;",
    '      if (!emu || !emu.gameManager) { replyErr("The emulator is not running yet."); return; }',
    '      if (emu.gameManager.supportsStates && !emu.gameManager.supportsStates()) { replyErr("This core does not support save states."); return; }',
    "      var st = emu.gameManager.getState();",
    "      var buf = st.buffer.slice(st.byteOffset, st.byteOffset + st.byteLength);",
    "      var send = function (shotBuf) {",
    '        var payload = { type: "ejs-save-state-data", requestId: d.requestId, size: buf.byteLength, state: buf };',
    "        var transfer = [buf];",
    "        if (shotBuf) { payload.screenshot = shotBuf; transfer.push(shotBuf); }",
    '        parent.postMessage(payload, "*", transfer);',
    "      };",
    '      if (typeof emu.gameManager.screenshot === "function") {',
    "        var done = false;",
    "        var timer = setTimeout(function () { if (!done) { done = true; send(null); } }, 2500);",
    "        emu.gameManager.screenshot().then(function (png) {",
    "          if (done) return; done = true; clearTimeout(timer);",
    "          var sb = null;",
    "          if (png && png.byteLength) sb = png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength);",
    "          send(sb);",
    "        }).catch(function () { if (!done) { done = true; clearTimeout(timer); send(null); } });",
    "      } else { send(null); }",
    "    } catch (err) { replyErr(String((err && err.message) || err || 'Save state failed.')); }",
    "  }",
    '  if (d.type === "ejs-load-state") {',
    "    try {",
    "      var emu2 = window.EJS_emulator;",
    '      if (!emu2 || !emu2.gameManager) throw new Error("The emulator is not running yet.");',
    "      emu2.gameManager.loadState(new Uint8Array(d.state));",
    '      parent.postMessage({ type: "ejs-load-state-done", requestId: d.requestId }, "*");',
    "    } catch (err) {",
    '      parent.postMessage({ type: "ejs-load-state-error", requestId: d.requestId, message: String((err && err.message) || err || "Load state failed.") }, "*");',
    "    }",
    "  }",
    "});",
    'window.addEventListener("error", function (e) { var r = e.error; parent.postMessage({ type: "ejs-error", message: String(e.message || "unknown error") + (e.lineno ? " (line " + e.lineno + ")" : "") + (r && r.stack ? "\\n" + String(r.stack).slice(0, 700) : "") }, "*"); }, true);',
    'window.addEventListener("unhandledrejection", function (e) { var r = e.reason; parent.postMessage({ type: "ejs-error", message: "Unhandled promise rejection: " + String((r && r.message) || r || "unknown") + (r && r.stack ? "\\n" + String(r.stack).slice(0, 700) : "") }, "*"); });',
    "</script>",
    '<script src="ejs/loader.js"></script>',
    "</body></html>",
  ].join("\n");
}

const stageScreen = $("#stage-screen");
const stageOverlay = $("#stage-overlay");
let frameEl = null;

function showOverlay(html, dark) {
  stageOverlay.innerHTML = html;
  stageOverlay.classList.toggle("dark", !!dark);
  stageOverlay.classList.remove("hidden");
}
function hideOverlay() { stageOverlay.classList.add("hidden"); }

function stageRender() {
  const rom = selectedRom();
  // tear down old frame
  if (frameEl) { frameEl.remove(); frameEl = null; }
  if (gameObjectUrl) { URL.revokeObjectURL(gameObjectUrl); gameObjectUrl = null; }
  stageBooted = false;

  // cartridge bar
  const nameEl = $("#cart-name"), badge = $("#cart-badge"), size = $("#cart-size");
  if (rom) {
    nameEl.textContent = rom.name;
    badge.textContent = systemOf(rom).short;
    badge.classList.remove("hidden");
    size.textContent = formatBytes(rom.sizeBytes);
  } else {
    nameEl.textContent = "No cartridge loaded — pick one from the shelf below.";
    badge.classList.add("hidden");
    size.textContent = "";
  }

  if (!rom) {
    showOverlay(
      '<p class="big">INSERT<br>CARTRIDGE</p>' +
      '<p class="note fami-blink">▼ load a ROM file to begin ▼</p>' +
      '<button type="button" class="btn primary" id="ov-load">⬆ LOAD ROM FILE</button>' +
      '<p class="note">.gb · .gbc · .gba play now. Game Gear, Lynx, WonderSwan, Neo Geo Pocket, DS and Master System files are identified and shelved for their cores.</p>'
    );
    $("#ov-load").addEventListener("click", () => $("#rom-file").click());
  } else if (!systemOf(rom).core) {
    showOverlay(
      '<p class="big">' + esc(systemOf(rom).label.toUpperCase()) + " CORE<br>NOT WIRED YET</p>" +
      '<p class="note">This ROM is saved on the shelf and the workshop knows what it is — its emulator core lands in a later wiring pass. Game Boy, Game Boy Color and Game Boy Advance play today.</p>'
    );
  } else {
    gameObjectUrl = URL.createObjectURL(rom.blob);
    frameEl = document.createElement("iframe");
    frameEl.title = rom.name + " on the emulator stage";
    frameEl.setAttribute("srcdoc", emulatorHtml(systemOf(rom).core, gameObjectUrl, rom.name));
    stageScreen.insertBefore(frameEl, stageOverlay);
    showOverlay(
      '<p class="big fami-blink">STARTING EMULATOR…</p>' +
      '<p class="note">The cartridge is in and the emulator core is loading — this clears the moment the game itself starts.</p>',
      true
    );
  }
  renderController();
  renderStatesPanel();
  updateDriverAvailability();
  updateStamp();
}

/* stage messages: boot signal, errors, save-state plumbing */
window.addEventListener("message", (e) => {
  if (!frameEl || e.source !== frameEl.contentWindow) return;
  const d = e.data;
  if (!d || typeof d.type !== "string") return;
  if (d.type === "ejs-game-started") {
    stageBooted = true;
    hideOverlay();
    renderStatesPanel();
  }
  if (d.type === "ejs-error") {
    showOverlay(
      '<p class="big">THE EMULATOR HIT A SNAG</p>' +
      '<pre class="err">' + esc(typeof d.message === "string" ? d.message : "unknown error") + "</pre>" +
      '<button type="button" class="btn primary" id="ov-retry">↺ RETRY</button>',
      true
    );
    const b = $("#ov-retry");
    if (b) b.addEventListener("click", () => { loadNonce++; stageRender(); });
  }
  handleStateMessage(d);
});

/* ========================= auto-driver =========================== */

const driver = {
  playing: false,
  mode: "dialogue",           // "dialogue" | "wander" | "fly" (fly is OFF by default)
  pos: 0,
  stepCount: 0,
  stepLabel: "Driver idle — press PLAY and it starts pressing buttons.",
  pressed: null,
  timers: [],
};
function later(fn, ms) { driver.timers.push(window.setTimeout(fn, ms)); }
function clearTimers() { driver.timers.forEach((t) => clearTimeout(t)); driver.timers = []; }
function currentButtons() { const r = selectedRom(); return r ? systemOf(r).buttons : SYSTEMS.gba.buttons; }

function dispatch(btn, type) {
  const win = frameEl && frameEl.contentWindow;
  const doc = frameEl && frameEl.contentDocument;
  if (!win || !doc) return;
  const spec = KEYMAP[btn];
  const ev = new KeyboardEvent(type, {
    key: spec.key, code: spec.code, bubbles: true, cancelable: true,
  });
  // keyCode/which are read-only on KeyboardEvent in some engines; set defensively.
  try { Object.defineProperty(ev, "keyCode", { value: spec.keyCode }); } catch (ignored) {}
  try { Object.defineProperty(ev, "which", { value: spec.keyCode }); } catch (ignored) {}
  doc.dispatchEvent(ev);
  win.dispatchEvent(ev);
}
function pressDown(btn) {
  driver.pressed = btn;
  renderPressed();
  if (btn) dispatch(btn, "keydown");
}
function releasePressed() {
  if (driver.pressed) dispatch(driver.pressed, "keyup");
  driver.pressed = null;
  renderPressed();
}
function renderPressed() {
  document.querySelectorAll("[data-btn]").forEach((el) => {
    el.classList.toggle("lit", el.getAttribute("data-btn") === driver.pressed);
  });
}

function filteredSteps() {
  return PROGRAMS[driver.mode].steps.filter((s) => currentButtons().includes(s.btn));
}
function nextStep() {
  if (driver.mode === "fly") return FlyBrain.next(currentButtons());
  const steps = filteredSteps();
  if (!steps.length) return null;
  const step = steps[driver.pos % steps.length];
  driver.pos += 1;
  return step;
}
function executeStep(step) {
  driver.stepCount += 1;
  driver.stepLabel = "Step " + driver.stepCount + ": " + step.label;
  if (step.btn) {
    pressDown(step.btn);
    later(releasePressed, step.hold);
  }
  renderLcd();
  updateStamp();
}
function scheduleNext(delay) {
  later(() => {
    if (!driver.playing) return;
    const step = nextStep();
    if (!step) { driver.playing = false; renderLcd(); return; }
    executeStep(step);
    let gap = step.hold + step.wait;
    // Scripted programs pause a beat at the end of each loop, like the original.
    if (driver.mode !== "fly" && driver.pos % Math.max(1, filteredSteps().length) === 0) gap += 1100;
    scheduleNext(gap);
  }, delay);
}
function handlePlay() {
  if (!coreReady()) return;
  driver.playing = true;
  if (frameEl) frameEl.focus();
  renderLcd();
  scheduleNext(250);
}
function handlePause() {
  driver.playing = false;
  clearTimers();
  releasePressed();
  driver.stepLabel = "Paused at step " + driver.stepCount + ". Press PLAY to keep driving.";
  renderLcd();
  updateStamp();
}
function handleNext() {
  if (!coreReady()) return;
  if (driver.playing) { // jump to the next step right now
    clearTimers();
    releasePressed();
    const step = nextStep();
    if (step) { executeStep(step); scheduleNext(step.hold + step.wait); }
    return;
  }
  const step = nextStep();
  if (step) { executeStep(step); later(releasePressed, step.hold + 30); }
}
function handleRestart() {
  driver.pos = 0;
  driver.stepCount = 0;
  FlyBrain.reset();
  releasePressed();
  if (driver.playing) { clearTimers(); scheduleNext(250); }
  else driver.stepLabel = "Driver reset — press PLAY and it starts pressing buttons.";
  renderLcd();
  updateStamp();
}
function handleMode(next) {
  driver.mode = next;
  driver.pos = 0;
  if (next === "fly") FlyBrain.reset();
  document.querySelectorAll("[data-mode]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.getAttribute("data-mode") === next)));
  if (driver.playing) { clearTimers(); releasePressed(); scheduleNext(250); }
  else driver.stepLabel = modeLabel(next) + " armed — press PLAY to run it.";
  renderLcd();
  updateStamp();
}
function modeLabel(m) {
  return m === "fly" ? "Fly Brain (inspired)" : PROGRAMS[m].label;
}
function renderLcd() {
  $("#lcd-mode").textContent = "AUTO-DRIVER · " + modeLabel(driver.mode).toUpperCase();
  $("#lcd-state").textContent = (driver.playing ? "▶ RUNNING" : "❚❚ HELD") + " · STEP " + driver.stepCount;
  $("#lcd-step").textContent = coreReady()
    ? driver.stepLabel
    : "Load a GB, GBC or GBA cartridge and the driver can run it.";
  $("#btn-play").classList.toggle("hidden", driver.playing);
  $("#btn-pause").classList.toggle("hidden", !driver.playing);
}
function updateDriverAvailability() {
  const ok = coreReady();
  ["#btn-play", "#btn-pause", "#btn-next", "#btn-restart"].forEach((s) => { $(s).disabled = !ok; });
}
function stopDriver() {
  driver.playing = false;
  clearTimers();
  releasePressed();
  driver.pos = 0;
  renderLcd();
}

$("#btn-play").addEventListener("click", handlePlay);
$("#btn-pause").addEventListener("click", handlePause);
$("#btn-next").addEventListener("click", handleNext);
$("#btn-restart").addEventListener("click", handleRestart);
document.querySelectorAll("[data-mode]").forEach((b) =>
  b.addEventListener("click", () => handleMode(b.getAttribute("data-mode"))));

/* ========================= controller ============================ */

function renderController() {
  const rom = selectedRom();
  const buttons = rom ? systemOf(rom).buttons : SYSTEMS.gb.buttons;
  const has = (b) => buttons.includes(b);
  $("#ctrl-title").innerHTML = (rom ? systemOf(rom).label.toUpperCase() : "NO SYSTEM") + "<br>CONTROLLER";
  const setVis = (sel, vis) => { const el = $(sel); if (el) el.classList.toggle("hidden", !vis); };
  setVis('[data-btn="l"]', has("l")); setVis("#shoulder-l-ph", !has("l"));
  setVis('[data-btn="r"]', has("r")); setVis("#shoulder-r-ph", !has("r"));
  setVis("#pill-select", has("select"));
  setVis("#pill-start", has("start"));
  setVis("#ab-a", has("a"));
  setVis("#ab-b", has("b"));
  renderPressed();
}
document.querySelectorAll("[data-btn]").forEach((el) => {
  el.addEventListener("click", () => {
    const btn = el.getAttribute("data-btn");
    pressDown(btn);
    window.setTimeout(releasePressed, 180);
    if (frameEl) frameEl.focus();
  });
});

/* ========================= save states =========================== */

let stateBusy = null; // "save" | "load" | null
let reqId = 0;
const pendingSaves = new Map();
const pendingLoads = new Map();

function romStates() {
  const r = selectedRom();
  return r ? states.filter((s) => s.romId === r.id) : [];
}
function statesReady() { return !!selectedRom() && coreReady() && stageBooted && !stateBusy; }

function renderStatesPanel() {
  const rom = selectedRom();
  const body = $("#states-body"), lede = $("#states-lede");
  if (!rom) {
    body.classList.add("hidden");
    lede.textContent = "Put a cartridge on stage and its save states will live here.";
    return;
  }
  if (!coreReady()) {
    body.classList.add("hidden");
    lede.textContent = "This system's emulator core isn't wired yet, so there is no running machine to snapshot. GB, GBC and GBA states work today.";
    return;
  }
  body.classList.remove("hidden");
  lede.innerHTML = "Not an in-game save: a state freezes the whole machine — every register " +
    "and byte of memory — the instant you tap, and restoring thaws it at that exact frame. " +
    "Mid-dialogue, mid-jump, boss door — no save point needed. In this standalone edition, " +
    "states are stored <strong>in this browser</strong>, so they survive reloads on this device.";
  $("#states-boot-note").classList.toggle("hidden", stageBooted);
  $("#btn-quick-save").disabled = !statesReady();
  $("#btn-save-state").disabled = !statesReady();
  const list = romStates();
  $("#btn-load-latest").disabled = !statesReady() || list.length === 0;
  $("#states-empty").classList.toggle("hidden", list.length > 0);
  const ul = $("#states-list");
  ul.innerHTML = "";
  for (const s of list) {
    const li = document.createElement("li");
    let thumb = '<span class="thumb-ph" aria-hidden="true">📷</span>';
    if (s.screenshotBlob) {
      const url = URL.createObjectURL(s.screenshotBlob);
      thumb = '<img class="thumb" alt="The screen at the moment this state was saved" src="' + url + '">';
    }
    li.innerHTML =
      thumb +
      '<div class="slot-main">' +
        '<div class="slot-label"><span class="slot-name" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(s.label) + "</span>" +
          '<button type="button" class="icon-btn small" data-act="rename" aria-label="Rename this save state">✎</button></div>' +
        '<div class="slot-meta">' + (s.label === "Quick save" ? '<span class="quick-badge">QUICK</span>' : "") +
          esc(formatStamp(s.createdAt)) + " · " + formatBytes(s.sizeBytes) + "</div>" +
      "</div>" +
      '<button type="button" class="btn gold tiny" data-act="load">LOAD</button>' +
      '<button type="button" class="icon-btn" data-act="delete" aria-label="Delete this save state">🗑</button>';
    li.querySelector('[data-act="load"]').addEventListener("click", () => loadState(s));
    li.querySelector('[data-act="delete"]').addEventListener("click", async () => {
      await storeDelete("states", s.id);
      states = states.filter((x) => x.id !== s.id);
      renderStatesPanel();
    });
    li.querySelector('[data-act="rename"]').addEventListener("click", () => {
      const nameEl = li.querySelector(".slot-name");
      const input = document.createElement("input");
      input.className = "text-input"; input.value = s.label; input.maxLength = 80;
      input.setAttribute("aria-label", "New name for this save state");
      nameEl.replaceWith(input);
      input.focus(); input.select();
      const commit = async () => {
        const next = input.value.trim();
        if (next) { s.label = next; await storePut("states", s); }
        renderStatesPanel();
      };
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); commit(); }
        if (e.key === "Escape") renderStatesPanel();
      });
      input.addEventListener("blur", commit);
    });
    ul.appendChild(li);
  }
}

function setStateStatus(msg, isError) {
  $("#states-status").textContent = isError ? "" : msg;
  $("#states-error").textContent = isError ? msg : "";
}

function requestStateFromStage() {
  return new Promise((resolve, reject) => {
    const win = frameEl && frameEl.contentWindow;
    if (!win) { reject(new Error("The stage isn't up — put a cartridge on stage first.")); return; }
    const id = ++reqId;
    const timer = window.setTimeout(() => {
      if (pendingSaves.delete(id)) reject(new Error("The emulator didn't answer in time — make sure the game is running, then try again."));
    }, 15000);
    pendingSaves.set(id, {
      resolve: (v) => { clearTimeout(timer); resolve(v); },
      reject: (e) => { clearTimeout(timer); reject(e); },
    });
    win.postMessage({ type: "ejs-request-save-state", requestId: id }, "*");
  });
}
function requestLoadIntoStage(buf) {
  return new Promise((resolve, reject) => {
    const win = frameEl && frameEl.contentWindow;
    if (!win) { reject(new Error("The stage isn't up — put a cartridge on stage first.")); return; }
    const id = ++reqId;
    const timer = window.setTimeout(() => {
      if (pendingLoads.delete(id)) reject(new Error("The emulator didn't answer in time — try loading again."));
    }, 15000);
    pendingLoads.set(id, {
      resolve: () => { clearTimeout(timer); resolve(); },
      reject: (e) => { clearTimeout(timer); reject(e); },
    });
    win.postMessage({ type: "ejs-load-state", requestId: id, state: buf }, "*", [buf]);
  });
}

async function saveState(quick) {
  const rom = selectedRom();
  if (!rom || !statesReady()) return;
  stateBusy = "save";
  renderStatesPanel();
  setStateStatus(quick ? "Freezing a quick state…" : "Freezing this exact moment…");
  try {
    const { state, screenshot } = await requestStateFromStage();
    const label = quick
      ? "Quick save"
      : $("#state-label").value.trim() || "Step " + driver.stepCount + " · " +
        new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const row = {
      romId: rom.id, label,
      sizeBytes: state.byteLength,
      stateBlob: new Blob([state], { type: "application/octet-stream" }),
      screenshotBlob: screenshot ? new Blob([screenshot], { type: "image/png" }) : null,
      createdAt: new Date().toISOString(),
    };
    row.id = await storePut("states", row);
    if (quick) {
      for (const old of states.filter((s) => s.romId === rom.id && s.label === "Quick save")) {
        await storeDelete("states", old.id);
      }
      states = states.filter((s) => !(s.romId === rom.id && s.label === "Quick save"));
    } else {
      $("#state-label").value = "";
    }
    states.unshift(row);
    setStateStatus("Saved — “" + label + "” is stored in this browser (" + formatBytes(row.sizeBytes) + "). It survives reloads on this device.");
  } catch (e) {
    setStateStatus(e instanceof Error ? e.message : "That save state didn't work — try again.", true);
  } finally {
    stateBusy = null;
    renderStatesPanel();
  }
}

async function loadState(row) {
  const rom = selectedRom();
  if (!rom || row.romId !== rom.id || !statesReady()) return;
  stateBusy = "load";
  renderStatesPanel();
  setStateStatus("Restoring “" + row.label + "”…");
  try {
    const buf = await row.stateBlob.arrayBuffer();
    await requestLoadIntoStage(buf);
    if (driver.playing) handlePause();
    setStateStatus("Restored “" + row.label + "” — the game is exactly where it was, instantly. Press PLAY to keep driving.");
  } catch (e) {
    setStateStatus(e instanceof Error ? e.message : "That state couldn't be restored — try again.", true);
  } finally {
    stateBusy = null;
    renderStatesPanel();
  }
}

function handleStateMessage(d) {
  if (d.type === "ejs-save-state-data" && typeof d.requestId === "number") {
    const p = pendingSaves.get(d.requestId);
    if (p && d.state instanceof ArrayBuffer) {
      pendingSaves.delete(d.requestId);
      p.resolve({ state: d.state, screenshot: d.screenshot instanceof ArrayBuffer ? d.screenshot : null });
    }
  }
  if (d.type === "ejs-save-state-error" && typeof d.requestId === "number") {
    const p = pendingSaves.get(d.requestId);
    if (p) { pendingSaves.delete(d.requestId); p.reject(new Error(typeof d.message === "string" ? d.message : "The save state failed.")); }
  }
  if (d.type === "ejs-load-state-done" && typeof d.requestId === "number") {
    const p = pendingLoads.get(d.requestId);
    if (p) { pendingLoads.delete(d.requestId); p.resolve(); }
  }
  if (d.type === "ejs-load-state-error" && typeof d.requestId === "number") {
    const p = pendingLoads.get(d.requestId);
    if (p) { pendingLoads.delete(d.requestId); p.reject(new Error(typeof d.message === "string" ? d.message : "The load state failed.")); }
  }
  if (d.type === "ejs-save-state-push" && d.state instanceof ArrayBuffer) {
    const rom = selectedRom();
    if (!rom) return;
    setStateStatus("The emulator's own save button sent a state — storing it…");
    const row = {
      romId: rom.id, label: "Emulator menu save",
      sizeBytes: d.state.byteLength,
      stateBlob: new Blob([d.state], { type: "application/octet-stream" }),
      screenshotBlob: null,
      createdAt: new Date().toISOString(),
    };
    storePut("states", row).then((id) => {
      row.id = id;
      states.unshift(row);
      renderStatesPanel();
      setStateStatus("Stored the emulator-menu state (" + formatBytes(row.sizeBytes) + ") — find it in the slots below.");
    }).catch(() => setStateStatus("That state couldn't be stored.", true));
  }
  if (d.type === "ejs-load-state-request") {
    const list = romStates();
    if (!list.length) { setStateStatus("No save states for this game yet — freeze one first.", true); return; }
    loadState(list[0]);
  }
}

$("#btn-quick-save").addEventListener("click", () => saveState(true));
$("#btn-save-state").addEventListener("click", () => saveState(false));
$("#btn-load-latest").addEventListener("click", () => {
  const list = romStates();
  if (list.length) loadState(list[0]);
});
$("#state-label").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); saveState(false); }
});

/* ============================ shelf ============================== */

const overrideSel = $("#system-override");
for (const id of SYSTEM_ORDER) {
  const o = document.createElement("option");
  o.value = id;
  o.textContent = SYSTEMS[id].label + (SYSTEMS[id].core ? "" : " (shelf only)");
  overrideSel.appendChild(o);
}
$("#rom-file").setAttribute("accept", ACCEPT_ATTR);
$("#btn-load-rom").addEventListener("click", () => $("#rom-file").click());
$("#rom-file").addEventListener("change", (e) => {
  const f = e.target.files && e.target.files[0];
  e.target.value = "";
  if (f) handleFile(f);
});

async function handleFile(file) {
  const errEl = $("#upload-error");
  const system = overrideSel.value !== "auto" ? overrideSel.value : detectSystem(file.name);
  if (!system) {
    errEl.textContent = "Couldn't tell which handheld that file belongs to — pick its system in the loader, then load it again.";
    return;
  }
  errEl.textContent = "";
  const row = {
    name: file.name, system, sizeBytes: file.size,
    blob: file, createdAt: new Date().toISOString(),
  };
  row.id = await storePut("roms", row);
  roms.push(row);
  selectedId = row.id;
  stopDriver();
  renderShelf();
  stageRender();
}

function renderShelf() {
  const status = $("#shelf-status");
  const groups = $("#shelf-groups");
  groups.innerHTML = "";
  if (!roms.length) {
    status.innerHTML = "The shelf is empty. Load a ROM and it stays here — saved in this " +
      "browser, still on the shelf next visit <em>on this device</em>.";
    return;
  }
  status.textContent = "";
  const sel = selectedRom();
  for (const id of SYSTEM_ORDER) {
    const group = roms.filter((r) => r.system === id);
    if (!group.length) continue;
    const info = SYSTEMS[id];
    const head = document.createElement("h3");
    head.className = "group-head";
    head.innerHTML = esc(info.label.toUpperCase()) +
      (info.core ? "" : '<span class="shelf-only">core not wired yet</span>');
    groups.appendChild(head);
    const ul = document.createElement("ul");
    ul.className = "rom-list";
    for (const rom of group) {
      const li = document.createElement("li");
      if (sel && rom.id === sel.id) li.className = "on-stage";
      li.innerHTML =
        '<span class="sys-badge" style="font-family:\'Press Start 2P\',monospace;font-size:9px;border:2px solid var(--border);background:var(--gold);border-radius:4px;padding:4px 6px;color:#262019">' + info.short + "</span>" +
        '<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:20px">' + esc(rom.name) + "</span>" +
        '<span style="font-size:18px;color:var(--dim)">' + formatBytes(rom.sizeBytes) + "</span>" +
        (sel && rom.id === sel.id
          ? '<span class="font-pixel" style="font-size:9px;color:var(--accent-deep)">ON STAGE</span>'
          : '<button type="button" class="btn tiny" data-act="stage">PUT ON STAGE</button>') +
        '<button type="button" class="icon-btn" data-act="del" aria-label="Remove this ROM from the library">🗑</button>';
      const stageBtn = li.querySelector('[data-act="stage"]');
      if (stageBtn) stageBtn.addEventListener("click", () => {
        selectedId = rom.id;
        stopDriver();
        renderShelf();
        stageRender();
      });
      li.querySelector('[data-act="del"]').addEventListener("click", async () => {
        await storeDelete("roms", rom.id);
        for (const s of states.filter((x) => x.romId === rom.id)) await storeDelete("states", s.id);
        states = states.filter((x) => x.romId !== rom.id);
        roms = roms.filter((x) => x.id !== rom.id);
        if (selectedId === rom.id) selectedId = null;
        stopDriver();
        renderShelf();
        stageRender();
      });
      ul.appendChild(li);
    }
    groups.appendChild(ul);
  }
}

/* ============================ notes ============================== */

let noteKind = "note";
let listening = false;
let recognition = null;

function speechCtor() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}
function currentStamp() {
  const rom = selectedRom();
  return rom ? rom.name + " · " + driver.stepLabel : driver.stepLabel;
}
function updateStamp() { $("#note-stamp").textContent = currentStamp(); }

function renderNotes() {
  const ul = $("#note-list");
  ul.innerHTML = "";
  if (!notes.length) {
    const li = document.createElement("li");
    li.style.border = "0"; li.style.background = "transparent";
    li.innerHTML = '<p class="note-text" style="color:var(--dim)">No entries yet. When something on stage looks off, dictate it here — it will still be here after a reload, in this browser.</p>';
    ul.appendChild(li);
    return;
  }
  for (const n of notes) {
    const li = document.createElement("li");
    li.innerHTML =
      '<div class="note-head">' +
        '<span class="note-kind ' + n.kind + '">' + (n.kind === "bug" ? "BUG" : "NOTE") + "</span>" +
        '<span class="note-when">' + esc(formatStamp(n.createdAt)) + "</span>" +
        '<span class="note-actions">' +
          '<button type="button" data-act="flip">' + (n.kind === "bug" ? "→ NOTE" : "→ BUG") + "</button>" +
          '<button type="button" data-act="del" aria-label="Delete this entry">🗑</button>' +
        "</span></div>" +
      '<p class="note-text">' + esc(n.text) + "</p>" +
      (n.beatLabel ? '<p class="note-beat">' + esc(n.beatLabel) + "</p>" : "");
    li.querySelector('[data-act="flip"]').addEventListener("click", async () => {
      n.kind = n.kind === "bug" ? "note" : "bug";
      await storePut("notes", n);
      renderNotes();
    });
    li.querySelector('[data-act="del"]').addEventListener("click", async () => {
      await storeDelete("notes", n.id);
      notes = notes.filter((x) => x.id !== n.id);
      renderNotes();
    });
    ul.appendChild(li);
  }
}

document.querySelectorAll("[data-kind]").forEach((b) =>
  b.addEventListener("click", () => {
    noteKind = b.getAttribute("data-kind");
    document.querySelectorAll("[data-kind]").forEach((x) =>
      x.setAttribute("aria-pressed", String(x.getAttribute("data-kind") === noteKind)));
  }));

async function submitNote() {
  const text = $("#note-draft").value.trim();
  const err = $("#note-error");
  if (!text) { err.textContent = "Write or dictate something first — blank entries aren't saved."; return; }
  err.textContent = "";
  const row = { text, kind: noteKind, beatLabel: currentStamp(), createdAt: new Date().toISOString() };
  row.id = await storePut("notes", row);
  notes.unshift(row);
  $("#note-draft").value = "";
  renderNotes();
}
$("#btn-add-note").addEventListener("click", submitNote);
$("#note-draft").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); submitNote(); }
});

$("#btn-mic").addEventListener("click", () => {
  const status = $("#mic-status");
  if (listening) { if (recognition) recognition.stop(); return; }
  const Ctor = speechCtor();
  if (!Ctor) {
    status.textContent = "This browser has no speech recognition — typing always works.";
    status.classList.remove("hidden");
    return;
  }
  const rec = new Ctor();
  recognition = rec;
  rec.lang = "en-US";
  rec.interimResults = true;
  rec.continuous = true;
  const input = $("#note-draft");
  const base = input.value.trim() ? input.value.trim() + " " : "";
  let finalText = "";
  rec.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (!r) continue;
      const t = (r[0] && r[0].transcript) || "";
      if (r.isFinal) finalText += t; else interim += t;
    }
    input.value = base + finalText + interim;
  };
  rec.onend = () => {
    listening = false;
    $("#btn-mic").classList.remove("listening");
    $("#btn-mic").setAttribute("aria-pressed", "false");
    status.classList.add("hidden");
  };
  rec.onerror = (e) => {
    listening = false;
    $("#btn-mic").classList.remove("listening");
    if (e.error === "not-allowed") status.textContent = "Microphone permission was blocked — typing always works.";
    else if (e.error && e.error !== "aborted") status.textContent = "Dictation stopped unexpectedly — typing always works.";
    status.classList.remove("hidden");
  };
  try {
    rec.start();
    listening = true;
    $("#btn-mic").classList.add("listening");
    $("#btn-mic").setAttribute("aria-pressed", "true");
    status.textContent = "Listening… speak now, tap the mic again to stop.";
    status.classList.remove("hidden");
  } catch (err) {
    status.textContent = "Dictation couldn't start — typing always works.";
    status.classList.remove("hidden");
  }
});
if (!speechCtor()) $("#mic-unsupported").classList.remove("hidden");

/* ======================== customization ==========================
   Themes + panel sizes/order + named layout slots. Everything is
   CSS-variable / flex-order driven — applying a layout never
   re-renders the app, so it costs nothing on a phone. Layouts are
   kept in localStorage (this browser only, like everything here). */

const THEMES = [
  { id: "famicom", name: "Famicom", sw: ["#e9dcbb", "#b3271e", "#d9a441"] },
  { id: "gameboy", name: "Game Boy Greens", sw: ["#9bbc0f", "#306230", "#0f380f"] },
  { id: "arcade", name: "Dark Arcade", sw: ["#0b0b14", "#ff2e63", "#08d9d6"] },
  { id: "clean", name: "Clean Light", sw: ["#ffffff", "#2563eb", "#f59e0b"] },
];
const PANEL_DEFS = [
  { id: "stage", name: "Stage" },
  { id: "driver", name: "Driver controls" },
  { id: "states", name: "Save states" },
  { id: "controller", name: "Controller" },
  { id: "shelf", name: "Cartridge shelf" },
  { id: "notes", name: "Notes panel" },
];
const SIZES = ["s", "m", "l", "xl"];
const DEFAULT_LAYOUT = {
  theme: "famicom",
  panels: {
    stage: { size: "l", order: 1 }, driver: { size: "l", order: 2 },
    states: { size: "l", order: 3 }, controller: { size: "l", order: 4 },
    shelf: { size: "l", order: 5 }, notes: { size: "m", order: 6 },
  },
};
const PRESETS = {
  classic: { name: "Classic", panels: DEFAULT_LAYOUT.panels },
  theatre: { name: "Theatre (stage first, wide)", panels: {
    stage: { size: "xl", order: 1 }, driver: { size: "m", order: 2 },
    controller: { size: "m", order: 3 }, states: { size: "m", order: 4 },
    shelf: { size: "m", order: 5 }, notes: { size: "m", order: 6 } } },
  notesfirst: { name: "Notes first", panels: {
    notes: { size: "m", order: 1 }, stage: { size: "l", order: 2 },
    driver: { size: "l", order: 3 }, controller: { size: "l", order: 4 },
    states: { size: "l", order: 5 }, shelf: { size: "l", order: 6 } } },
  stacked: { name: "All stacked", panels: {
    stage: { size: "xl", order: 1 }, driver: { size: "xl", order: 2 },
    states: { size: "xl", order: 3 }, controller: { size: "xl", order: 4 },
    shelf: { size: "xl", order: 5 }, notes: { size: "xl", order: 6 } } },
};
const LS_LAYOUT = "workshop-standalone-layout";
const LS_SLOTS = "workshop-standalone-layout-slots";
const MAX_SLOTS = 6;

let layout = loadLayout();
let slots = loadSlots();

function clone(o) { return JSON.parse(JSON.stringify(o)); }
function loadLayout() {
  try {
    const raw = localStorage.getItem(LS_LAYOUT);
    if (raw) {
      const parsed = JSON.parse(raw);
      const merged = clone(DEFAULT_LAYOUT);
      if (parsed.theme) merged.theme = parsed.theme;
      for (const id of Object.keys(merged.panels)) {
        if (parsed.panels && parsed.panels[id]) {
          if (SIZES.includes(parsed.panels[id].size)) merged.panels[id].size = parsed.panels[id].size;
          if (typeof parsed.panels[id].order === "number") merged.panels[id].order = parsed.panels[id].order;
        }
      }
      return merged;
    }
  } catch (ignored) {}
  return clone(DEFAULT_LAYOUT);
}
function loadSlots() {
  try { return JSON.parse(localStorage.getItem(LS_SLOTS) || "[]"); } catch (ignored) { return []; }
}
function persistLayout() { try { localStorage.setItem(LS_LAYOUT, JSON.stringify(layout)); } catch (ignored) {} }
function persistSlots() { try { localStorage.setItem(LS_SLOTS, JSON.stringify(slots)); } catch (ignored) {} }

function applyLayout() {
  document.documentElement.setAttribute("data-theme", layout.theme);
  for (const def of PANEL_DEFS) {
    const el = document.querySelector('[data-panel="' + def.id + '"]');
    const cfg = layout.panels[def.id];
    if (el && cfg) {
      el.setAttribute("data-size", cfg.size);
      el.style.order = String(cfg.order);
    }
  }
  renderCustomize();
}
function orderedPanelIds() {
  return PANEL_DEFS.map((d) => d.id).sort((a, b) => layout.panels[a].order - layout.panels[b].order);
}
function movePanel(id, dir) {
  const ids = orderedPanelIds();
  const i = ids.indexOf(id);
  const j = i + dir;
  if (j < 0 || j >= ids.length) return;
  const other = ids[j];
  const tmp = layout.panels[id].order;
  layout.panels[id].order = layout.panels[other].order;
  layout.panels[other].order = tmp;
  persistLayout();
  applyLayout();
}

function renderCustomize() {
  // theme chips
  const trow = $("#theme-row");
  trow.innerHTML = "";
  for (const t of THEMES) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "theme-chip";
    b.setAttribute("aria-pressed", String(layout.theme === t.id));
    b.innerHTML = '<span class="sw">' + t.sw.map((c) => '<span style="background:' + c + '"></span>').join("") + "</span>" + esc(t.name);
    b.addEventListener("click", () => { layout.theme = t.id; persistLayout(); applyLayout(); });
    trow.appendChild(b);
  }
  // presets
  const prow = $("#preset-row");
  prow.innerHTML = "";
  for (const [key, preset] of Object.entries(PRESETS)) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = preset.name.toUpperCase();
    b.addEventListener("click", () => {
      layout.panels = clone(preset.panels);
      persistLayout();
      applyLayout();
    });
    prow.appendChild(b);
  }
  // per-element rows
  const rows = $("#element-rows");
  rows.innerHTML = "";
  for (const id of orderedPanelIds()) {
    const def = PANEL_DEFS.find((d) => d.id === id);
    const cfg = layout.panels[id];
    const row = document.createElement("div");
    row.className = "el-row";
    let seg = "";
    for (const s of SIZES) {
      seg += '<button type="button" data-size="' + s + '" aria-pressed="' + String(cfg.size === s) + '">' + s.toUpperCase() + "</button>";
    }
    row.innerHTML =
      '<span class="el-name">' + esc(def.name) + "</span>" +
      '<span class="seg" role="group" aria-label="Size for ' + esc(def.name) + '">' + seg + "</span>" +
      '<span class="move-btns">' +
        '<button type="button" data-move="-1" aria-label="Move ' + esc(def.name) + ' earlier">↑</button>' +
        '<button type="button" data-move="1" aria-label="Move ' + esc(def.name) + ' later">↓</button>' +
      "</span>";
    row.querySelectorAll("[data-size]").forEach((b) =>
      b.addEventListener("click", () => {
        layout.panels[id].size = b.getAttribute("data-size");
        persistLayout();
        applyLayout();
      }));
    row.querySelectorAll("[data-move]").forEach((b) =>
      b.addEventListener("click", () => movePanel(id, Number(b.getAttribute("data-move")))));
    rows.appendChild(row);
  }
  // slots
  const ul = $("#layout-slots");
  ul.innerHTML = "";
  if (!slots.length) {
    const li = document.createElement("li");
    li.innerHTML = '<span class="slot-name" style="color:var(--dim)">No saved layouts yet.</span>';
    ul.appendChild(li);
  }
  slots.forEach((slot, idx) => {
    const li = document.createElement("li");
    li.innerHTML =
      '<span class="slot-name">' + esc(slot.name) + "</span>" +
      (slot.active ? '<span class="active-tag">ACTIVE</span>' : "") +
      '<button type="button" class="btn tiny gold" data-act="apply">APPLY</button>' +
      '<button type="button" class="btn tiny" data-act="rename">RENAME</button>' +
      '<button type="button" class="btn tiny" data-act="delete">DELETE</button>';
    li.querySelector('[data-act="apply"]').addEventListener("click", () => {
      layout = clone(slot.layout);
      slots.forEach((s) => { s.active = false; });
      slot.active = true;
      persistLayout(); persistSlots(); applyLayout();
      setLayoutStatus("Applied “" + slot.name + "”.");
    });
    li.querySelector('[data-act="rename"]').addEventListener("click", () => {
      const nameEl = li.querySelector(".slot-name");
      const input = document.createElement("input");
      input.className = "text-input"; input.value = slot.name; input.maxLength = 40;
      input.setAttribute("aria-label", "New name for this layout");
      nameEl.replaceWith(input);
      input.focus(); input.select();
      const commit = () => {
        const next = input.value.trim();
        if (next) { slot.name = next; persistSlots(); }
        renderCustomize();
      };
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); commit(); }
        if (e.key === "Escape") renderCustomize();
      });
      input.addEventListener("blur", commit);
    });
    li.querySelector('[data-act="delete"]').addEventListener("click", () => {
      slots.splice(idx, 1);
      persistSlots();
      renderCustomize();
      setLayoutStatus("Deleted “" + slot.name + "”.");
    });
    ul.appendChild(li);
  });
}
function setLayoutStatus(msg) { $("#layout-status").textContent = msg; }

$("#customize-toggle").addEventListener("click", () => {
  const panel = $("#customize-panel");
  const open = panel.classList.toggle("hidden") === false;
  $("#customize-toggle").setAttribute("aria-expanded", String(open));
});
$("#layout-save").addEventListener("click", () => {
  const name = $("#layout-name").value.trim();
  if (!name) { setLayoutStatus("Give the layout a name first — blank names aren't saved."); return; }
  if (slots.length >= MAX_SLOTS) { setLayoutStatus("All " + MAX_SLOTS + " layout slots are full — delete one first."); return; }
  slots.forEach((s) => { s.active = false; });
  slots.push({ name, layout: clone(layout), active: true });
  persistSlots();
  $("#layout-name").value = "";
  renderCustomize();
  setLayoutStatus("Saved “" + name + "” — it lives in this browser, in slot " + slots.length + " of " + MAX_SLOTS + ".");
});
$("#layout-reset").addEventListener("click", () => {
  layout = clone(DEFAULT_LAYOUT);
  slots.forEach((s) => { s.active = false; });
  persistLayout(); persistSlots(); applyLayout();
  setLayoutStatus("Back to the default Famicom layout.");
});

/* ============================ boot =============================== */

(async function init() {
  applyLayout();
  try {
    roms = await storeAll("roms");
    notes = (await storeAll("notes")).sort((a, b) => b.id - a.id);
    states = (await storeAll("states")).sort((a, b) => b.id - a.id);
  } catch (e) {
    $("#shelf-status").textContent = "This browser blocked local storage for this page, so the shelf can't open. " + (e && e.message ? e.message : "");
  }
  renderShelf();
  renderNotes();
  stageRender();
  renderLcd();
})();
