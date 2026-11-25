const COLORS = ["#DC322F", "#268BD2", "#3CA03C", "#C846A0"];
const NAMES = ["TÚ", "1", "2", "3"];
const LABELS = ["Tú", "Bot 1", "Bot 2", "Bot 3"];
const SAY = {
  left: "ir a la izquierda",
  forward: "ir recto",
  right: "ir a la derecha",
};
const ICON = { left: "left", forward: "move_moveforward", right: "right" };
const TILE = {
  M: "meta",
  "#": "wall",
  ".": "free",
  a: "free tb",
  b: "free tp",
};
const VIEW = 6;
const wide = matchMedia("(min-width: 900px)");

const SOUNDS = {
  music: "assets/audio/synthetic.opus",
  move: "assets/move.mp3",
  tap: "assets/audio/click.mp3",
  correct: "assets/correct.mp3",
  wrong: "assets/wrong.mp3",
  end: "assets/end.mp3",
};
const CREDITS = [
  "<b>Lightspeed</b> 2026 - Apache License 2.0",
  "Música: Synthetic - FSM Team & < e s c p >. Licencia: Creative Commons / Attribution 4.0 International (CC BY 4.0).",
  "Efectos de sonido: Cristofer Apaza. Licencia: CC0 1.0 Universal.",
  "Pictograms author: Sergio Palao. Origin: ARASAAC (http://www.arasaac.org). License: CC (BY-NC-SA). Owner: Government of Aragon (Spain)",
];

const STAR = `<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,1.5 15.2,8.4 22.6,9.2 17,14.2 18.7,21.6 12,17.8 5.3,21.6 7,14.2 1.4,9.2 8.8,8.4" fill="#FFC21A" stroke="#172033" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
const HEART = `<svg class="heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-8.5-5.4-8.5-11.2A4.6 4.6 0 0 1 12 7.4a4.6 4.6 0 0 1 8.5 2.4C20.5 15.6 12 21 12 21z" fill="#FFC21A" stroke="#172033" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
const CHECK = `<svg class="check" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#1F7A45"/><path d="M6.5 12.5l3.8 3.8 7.2-8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const HOME = `<svg viewBox="0 0 24 24" width="44" height="44" aria-hidden="true"><path d="M3 11.5L12 3l9 8.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" fill="#FFD23F" stroke="#172033" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
const TROPHY = `<svg class="trophy" viewBox="0 0 120 120" aria-hidden="true"><path d="M32 22H12v10a24 24 0 0 0 24 24M88 22h20v10a24 24 0 0 1-24 24" fill="none" stroke="#172033" stroke-width="5" stroke-linecap="round"/><path d="M30 10h60v32a30 30 0 0 1-60 0z" fill="#FFD23F" stroke="#172033" stroke-width="5" stroke-linejoin="round"/><rect x="52" y="72" width="16" height="16" fill="#FFD23F" stroke="#172033" stroke-width="5"/><rect x="34" y="88" width="52" height="16" rx="5" fill="#FFD23F" stroke="#172033" stroke-width="5"/></svg>`;

const app = document.getElementById("app");
let state = null;
let loading = true; // Python (Pyodide) still downloading in the background
let pendingLoad = false; // the player asked to start a game before Python was ready
let loadToken = 0;
let loadMsg = "Cargando Python...";

function setMsg(text) {
  loadMsg = text;
  const el = document.getElementById("loadmsg");
  if (el) el.textContent = text;
}
const nextPaint = () =>
  new Promise((r) => requestAnimationFrame(() => setTimeout(r)));

let utterance,
  voices = [],
  ttsLang = localStorage.getItem("ttsLang"),
  settingsOpen = false,
  infoOpen = false;
let difficulty = 2;
let solo = false;
const setSolo = (v) => {
  solo = v;
  render(false);
};
let tutorialStep = null,
  pendingLevel = null,
  optSel = 0;
const newGame = (n = difficulty) => {
  if (localStorage.getItem("tutorialDone") !== "1") {
    pendingLevel = n;
    return startTutorial();
  }
  difficulty = n;
  infoOpen = false;
  resetMotion();
  call(`new/${n}?solo=${solo}`);
};

let sound = localStorage.getItem("sound") !== "off";
const audio = Object.fromEntries(
  Object.entries(SOUNDS).map(([name, src]) => [name, new Audio(src)]),
);
audio.music.loop = true;
audio.music.volume = 0.4;

const play = (name) => {
  if (!sound) return;
  audio[name].currentTime = 0;
  audio[name].play().catch(() => { });
};

document.addEventListener("click", (e) => {
  if (sound && audio.music.paused) audio.music.play().catch(() => { });
  if (e.target.closest("a, button")) play("tap");
});

const pic = (name, alt, size) =>
  `<img class="pic" src="assets/${name}.webp" alt="${alt}" style="--s:${size}px">`;
const num = (n, size) => pic(`number_${n}`, `Número ${n}`, size);
// Image theme for the counting objects: assets/objects/<THEME>_<n>.webp
// If an image is missing, it falls back to the ARASAAC number pictogram.
const THEME = "apple";
const quant = (n, size) =>
  `<span class="quant"><img class="pic" src="assets/objects/${THEME}_${n}.webp" alt="${n}" style="--s:${size}px" onerror="this.onerror=null;this.src='assets/number_${n}.webp'"><b class="qn">${n}</b></span>`;
const numTile = (n) => `<span class="tile-p">${quant(n, 70)}</span>`;
const speaker = (text) =>
  !ttsLang
    ? ""
    : `<button class="tts" aria-label="Escuchar" onclick="say('${text}')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9.5v5h4l5 4v-13l-5 4z" fill="#172033"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="#172033" stroke-width="2" stroke-linecap="round"/></svg></button>`;
const bar = (s) =>
  `<div class="bar"><span class="brand">Lightspeed</span><span class="score">${STAR}<b>${s.points[0]}</b><span>puntos</span></span></div>`;
const go = (label, action) =>
  `<a class="btn go" onclick="${action}"><span class="tile-p">${pic("move_moveforward", "Avanzar", 56)}</span>${label}</a>`;

function loadVoices() {
  voices = speechSynthesis.getVoices();
  const before = ttsLang;
  if (!voices.some((v) => v.lang === ttsLang)) {
    ttsLang =
      (voices.find((v) => v.lang.startsWith("es")) || voices[0] || {}).lang ||
      null;
  }
  if (ttsLang !== before) render(false);
  else if (settingsOpen) refreshChrome(false);
}
speechSynthesis.onvoiceschanged = loadVoices;

function say(text) {
  if (!ttsLang || !sound) return;
  speechSynthesis.cancel();
  utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voices.find((v) => v.lang === ttsLang);
  utterance.lang = ttsLang;
  setTimeout(() => speechSynthesis.speak(utterance), 100);
}

function setLang(lang) {
  ttsLang = lang;
  localStorage.setItem("ttsLang", lang);
  say("Hola");
}

// Rebuild only the gear / info buttons and their panels, without re-rendering
// (and re-animating / re-speaking) the current screen underneath.
function refreshChrome(anim = true) {
  app.querySelectorAll(".gear, .settings, .infobtn").forEach((el) => el.remove());
  app.insertAdjacentHTML("beforeend", chrome());
  if (!motion || !anim) return;
  if (settingsOpen || infoOpen)
    animate(".settings", { scale: [0.9, 1], opacity: [0, 1], duration: 250, ease: "outQuad" });
  if (settingsOpen)
    animate(".gear", { rotate: [0, 90], duration: 400, ease: "outBack" });
}

function toggleSettings() {
  settingsOpen = !settingsOpen;
  refreshChrome();
}

function setSound(on) {
  sound = on;
  localStorage.setItem("sound", on ? "on" : "off");
  if (on) audio.music.play().catch(() => { });
  else {
    audio.music.pause();
    speechSynthesis.cancel();
  }
}

function toggleInfo() {
  infoOpen = !infoOpen;
  refreshChrome();
}

const langName = (code) => {
  try {
    return new Intl.DisplayNames(["es"], { type: "language" }).of(
      code.replace("_", "-"),
    );
  } catch {
    return code;
  }
};

function settingsPanel() {
  if (!settingsOpen) return "";
  const langs = [...new Set(voices.map((v) => v.lang))].sort();
  const voice = ttsLang
    ? `<label>Idioma de la voz<select onchange="setLang(this.value)">${langs
      .map(
        (l) =>
          `<option value="${l}"${l === ttsLang ? " selected" : ""}>${langName(l)}</option>`,
      )
      .join("")}</select></label>`
    : `<p>No hay voces instaladas. El audio está desactivado.</p>`;
  const animations = `<label><input type="checkbox" ${motion ? "checked" : ""} onchange="setMotion(this.checked)"> Animaciones</label>`;
  const audioToggle = `<label><input type="checkbox" ${sound ? "checked" : ""} onchange="setSound(this.checked)"> Sonido</label>`;
  return `<div class="settings">${voice}${animations}${audioToggle}</div>`;
}

// Python runs in a Web Worker (pyworker.js); we talk to it with messages.
const worker = new Worker("pyworker.js");
const waiting = new Map();
let rpcId = 0;
const ready = new Promise((resolve, reject) => {
  worker.onmessage = ({ data: m }) => {
    if (m.type === "msg") setMsg(m.text);
    else if (m.type === "ready") {
      loading = false; // no re-render: the menu / tutorial keep running untouched
      resolve();
    } else if (m.type === "error") reject(new Error(m.text));
    else if (m.type === "result") {
      const w = waiting.get(m.id);
      waiting.delete(m.id);
      if (m.error) w.reject(new Error(m.error));
      else w.resolve(m.json);
    }
  };
  worker.onerror = (e) => reject(new Error(e.message || "Error del worker"));
});
ready.catch((e) => {
  console.error(e);
  setMsg("No se pudo cargar. Recarga la página.");
  document.querySelector(".spinner")?.remove();
});
const request = (kind, arg, solo) =>
  new Promise((resolve, reject) => {
    const id = ++rpcId;
    waiting.set(id, { resolve, reject });
    worker.postMessage({ id, kind, arg, solo });
  });


async function call(path) {
  // Only block with a loading screen if a game is requested before Python is ready.
  const waited = path.startsWith("new/") && loading;
  const token = ++loadToken;
  if (waited) {
    pendingLoad = true;
    render();
    say("Un momento. Cargando el juego.");
  }
  await ready;
  if (waited) {
    if (!pendingLoad || token !== loadToken) return; // cancelled or superseded
    pendingLoad = false;
  }
  const [route, query] = path.split("?");
  const [kind, arg] = route.split("/");
  const solo = new URLSearchParams(query).get("solo") === "true";
  const json = await request(kind, arg, solo);
  state = JSON.parse(json);
  if (state.phase === "over") play("end");
  else if (kind === "move") play("move");
  else if (kind === "answer")
    play(state.feedback === "ok" ? "correct" : "wrong");
  render();
  if (kind === "new") slideIntoGame();
}

function board(s) {
  const tokens = [...s.bots.keys()]
    .map((i) => i + 1)
    .concat(0)
    .map((i) => [i, i === 0 ? s.player : s.bots[i - 1]]);
  const dest = s.suggestion && s.suggestion.to;
  const cols = s.layout[0].length;
  const size = s.demo ? 56 : wide.matches ? 72 : Math.min(56, Math.floor(340 / cols));
  const rows = Math.min(VIEW, s.layout.length);
  const tiles = s.layout
    .map((row, r) =>
      [...row]
        .map((ch, c) => {
          const here = tokens
            .filter(([, p]) => p[0] === r && p[1] === c)
            .map(
              ([id]) =>
                `<span class="tok" data-id="${id}" style="background:${COLORS[id]}">${NAMES[id]}</span>`,
            )
            .join("");
          const pts = s.bonus[ch]
            ? `${pic("boost", "Casilla de puntos", 24)}<b>+${s.bonus[ch]}</b>`
            : "";
          const mark = dest && dest[0] === r && dest[1] === c ? " dest" : "";
          return `<div class="tile ${TILE[ch]}${mark}">${pts}${here}</div>`;
        })
        .join(""),
    )
    .join("");
  return `<div class="map" data-size="${size}" style="--t:${size}px;--cols:${cols};--rows:${rows}" role="img" aria-label="Mapa de la pista: ${cols} carriles, meta arriba"><div class="view"><div class="grid" style="--pr:${s.player[0]};--pc:${s.player[1]}">${tiles}</div></div></div>`;
}

function operation(c, slot) {
  return `<div class="op">${numTile(c.a)}<span class="sym">${c.op === "+" ? "+" : "−"}</span>${numTile(c.b)}<span class="sym">=</span>${slot}</div>`;
}

function moveScreen(s) {
  const sug = s.suggestion.name;
  const moves = ["left", "forward", "right"]
    .map((name) => {
      const off = s.legal.includes(name) ? "" : " off";
      const star = name === sug ? `<i>${STAR}</i>` : "";
      return `<a class="mv${name === sug ? " sug" : ""}${off}" aria-label="${SAY[name]}" onclick="call('move/${name}')">${pic(ICON[name], SAY[name], 92)}${star}</a>`;
    })
    .join("");
  return `${bar(s)}${board(s)}
    <div class="legend"><span class="lg tb">${pic("boost", "", 18)}+10</span><span class="lg tp">${pic("boost", "", 18)}+20</span><span class="lg ds">Destino sugerido</span></div>
    <div class="tutor">${pic(ICON[sug], SAY[sug], 76)}<div><b>El tutor sugiere</b><br>${SAY[sug]}</div>${speaker(`El tutor sugiere ${SAY[sug]}`)}</div>
    <div class="moves">${moves}</div>`;
}

function challengeScreen(s) {
  const c = s.challenge;
  const kind = c.value === 20 ? ["tp", "P"] : ["tb", "B"];
  const retry = s.feedback === "retry";
  optSel = c.options.findIndex((n) => !s.tried.includes(n));
  const options = c.options
    .map(
      (n) =>
        `<a class="opt${s.tried.includes(n) ? " tried" : ""}${n === c.options[optSel] ? " kb" : ""}" aria-label="Número ${n}" onclick="call('answer/${n}')">${quant(n, 100)}</a>`,
    )
    .join("");
  return `${bar(s)}
    <div class="lockchip ${kind[0]}">${pic("blocked", "Candado", 46)}<span><b>Casilla ${kind[1]}</b> +${c.value} puntos</span></div>
    <div class="panel">${speaker(`${c.a} ${c.op === "+" ? "más" : "menos"} ${c.b}`)}${operation(c, `<span class="slot"><b>?</b></span>`)}</div>
    ${retry ? `<div class="soft">${HEART}<div><b>¡Casi!</b><br>Inténtalo otra vez</div></div>` : ""}
    <div class="opts">${options}</div>
    <div class="tries" aria-label="Intento ${s.tried.length + 1} de 2"><i class="on"></i><i class="${retry ? "on" : ""}"></i></div>`;
}

function feedbackScreen(s) {
  const c = s.challenge;
  const result = quant(c.answer, 70);
  const body =
    s.feedback === "ok"
      ? `<div class="center grow ok"><div class="stars">${STAR}${STAR}${STAR}</div><h1 class="big ok">¡Muy bien!</h1>${speaker("¡Muy bien!")}
        <div class="panel okp">${operation(c, `<span class="slot done">${result}${CHECK}</span>`)}</div>
        <div class="plus">${STAR}<b>+${c.value} puntos</b></div></div>`
      : `<div class="center grow"><div class="soft wide">${HEART}<div><b>¡Buen intento!</b><br>La respuesta era ${c.answer}</div></div>${speaker(`Buen intento. La respuesta era ${c.answer}`)}
        <div class="panel okp">${operation(c, `<span class="slot shown">${result}</span>`)}</div></div>`;
  return `${bar(s)}${body}${go("Seguir", "call('next')")}`;
}

function overScreen(s) {
  const first = s.ranking[0].id === 0 && !s.solo;
  const mine = s.points[0];
  const rows = s.ranking
    .map(
      (r, i) =>
        `<div class="rk${r.id === 0 ? " me" : ""}"><span class="pos">${i + 1}</span><span class="tok" style="background:${COLORS[r.id]}">${NAMES[r.id]}</span><span class="nm">${LABELS[r.id]}</span><span class="pt">${STAR}<b>${r.points}</b></span></div>`,
    )
    .join("");
  return `<div class="band"></div>
    <div class="center">${TROPHY}<h1 class="big">¡Llegaste a la meta!</h1><p class="win">${first ? "Ganas con " : "Terminas con "}<b>${mine} puntos</b></p>${speaker(`Llegaste a la meta. ${first ? "Ganas" : "Terminas"} con ${mine} puntos`)}</div>
    <div class="ranking">${rows}</div>
    <div class="menu"><a class="btn go sm" onclick="newGame()"><span class="tile-p">${pic("move_moveforward", "Avanzar", 56)}</span>Jugar otra vez</a><a class="btn go sm alt" onclick="toMenu()"><span class="tile-p">${HOME}</span>Menú principal</a></div>`;
}

const figure = (id) =>
  `<span class="tok" style="background:${COLORS[id]}">${NAMES[id]}</span>`;

function startScreen() {
  const levels = ["Fácil", "Medio", "Difícil"]
    .map(
      (label, i) =>
        `<a class="btn lvl" aria-label="${label}" onclick="newGame(${i + 1})">${STAR.repeat(i + 1)}</a>`,
    )
    .join("");
  const menu = `<div class="mode">
        <a class="${solo ? "" : "on"}" aria-label="Con bots" onclick="setSolo(false)">${[0, 1, 2, 3].map(figure).join("")}</a>
        <a class="${solo ? "on" : ""}" aria-label="Solo" onclick="setSolo(true)">${figure(0)}</a>
      </div>
      ${levels}
      <a class="help" onclick="startTutorial()">Cómo jugar</a>`;
  return `<div class="band"></div>
  <div class="center grow"><div class="disc">${pic("boost", "Persona corriendo", 170)}</div><h1 class="title">Lightspeed</h1>${speaker("Lightspeed")}</div>
  <div class="menu">${menu}</div>`;
}

function chrome() {
  const info = state
    ? ""
    : `<button class="infobtn" aria-label="Información" onclick="toggleInfo()">i</button>${infoOpen
      ? `<div class="settings info">${CREDITS.map((t) => `<p>${t}</p>`).join("")}</div>`
      : ""
    }`;
  return `<button class="gear" aria-label="Ajustes" onclick="toggleSettings()">⚙</button>${settingsPanel()}${info}`;
}

function render(entrance = true) {
  const screens = {
    move: moveScreen,
    challenge: challengeScreen,
    feedback: feedbackScreen,
    over: overScreen,
  };
  app.classList.toggle("play", !!state && state.phase === "move");
  if (tutorialStep === null) stopDemo();
  app.classList.toggle("start", !state && tutorialStep === null && !pendingLoad);
  app.innerHTML =
    (tutorialStep !== null
      ? tutorialScreen()
      : pendingLoad
        ? loadingScreen()
        : state
          ? screens[state.phase](state)
          : startScreen()) + chrome();
  if (tutorialStep !== null) {
    if (scope) scope.revert();
    stopDemo();
    if (TUTORIAL[tutorialStep].demo) startDemo();
    else say(TUTORIAL[tutorialStep].text);
    return;
  }
  animateScreen(state, entrance);
  if (state && state.phase === "move")
    say(`El tutor sugiere ${SAY[state.suggestion.name]}`);
}

// ---------- Tutorial (first play, replayable from the menu) ----------
// The tutorial is just the live gameplay demo (see DEMO below).
const TUTORIAL = [{ demo: true, text: "Mira cómo se juega." }];
const BIGSTAR = STAR.replace('class="star"', 'class="star" style="width:150px;height:150px"');

function tutorialScreen() {
  const t = TUTORIAL[tutorialStep];
  const last = tutorialStep === TUTORIAL.length - 1;
  const dots = TUTORIAL.map((_, i) => `<i class="${i === tutorialStep ? "on" : ""}"></i>`).join("");
  const next = go(last ? "A jugar" : "Siguiente", "tutorialNext()");
  const prog = TUTORIAL.length < 2 ? "" : `<div class="tries tdots" aria-label="Paso ${tutorialStep + 1} de ${TUTORIAL.length}">${dots}</div>`;
  if (t.demo) {
    const spk = speaker("x").replace("say('x')", "say(document.querySelector('.tt').textContent)");
    return `<div class="demohead"><p class="big tt dc">${t.text}</p>${spk}</div>
      <div class="demo"><div class="demo-in">${demoBody(DEMO[0].s)}</div></div>
      ${prog}<div class="demo-step wait">${next}</div>
      <div class="skiprow"><a class="skip" onclick="startDemo()">Ver otra vez</a><a class="skip" onclick="endTutorial()">Saltar</a></div>`;
  }
  const size = t.pics.length > 1 ? 92 : 170;
  const pics = t.pics.map((p) => (p === "star" ? BIGSTAR : pic(p, "", size))).join("");
  return `<div class="band"></div>
    <div class="center grow"><div class="tpics">${pics}</div><p class="big tt">${t.text}</p>${speaker(t.text)}</div>
    ${prog}${next}
    <a class="skip" onclick="endTutorial()">Saltar</a>`;
}

// ---------- Scripted gameplay demo (shown inside the tutorial) ----------
const DB = {
  demo: true, solo: true, bots: [], tried: [], bonus: { a: 10, b: 20 },
  layout: ["MMMMM", "#...#", "#.a.#", "#...#", "#...#"],
  legal: ["left", "forward", "right"],
};
const D_MOVE1 = { ...DB, phase: "move", player: [4, 2], points: [0], suggestion: { name: "forward", to: [3, 2] } };
const D_MOVE2 = { ...DB, phase: "move", player: [3, 2], points: [0], suggestion: { name: "forward", to: [2, 2] } };
const D_SUM = { ...DB, phase: "challenge", player: [2, 2], points: [0], challenge: { a: 2, b: 1, op: "+", value: 10, answer: 3, options: [2, 3, 4, 5] } };
const D_OK = { ...D_SUM, phase: "feedback", feedback: "ok", points: [10] };
// press = element that gets the red "tap here" highlight shortly before the next frame
const DEMO = [
  { s: D_MOVE1, wait: 4000, text: "Tienes que llegar a la meta, arriba." },
  { s: D_MOVE1, wait: 5200, press: ".mv.sug", text: "El tutor sugiere ir recto. Toca la flecha con la estrella." },
  { s: D_MOVE2, wait: 4600, press: ".mv.sug", text: "Muy bien. Otra vez recto, hasta la casilla amarilla." },
  { s: D_SUM, wait: 4800, text: "Aquí hay una cuenta: 2 más 1. Cuenta las manzanas." },
  { s: D_SUM, wait: 3800, press: '.opt[aria-label="Número 3"]', text: "Son 3 manzanas. Toca el 3." },
  { s: D_OK, wait: 4500, text: "¡Muy bien! Ganas 10 puntos. Ya sabes jugar." },
];
let demoTimers = [],
  demoPrev = null,
  demoDone = false;
const demoBody = (st) =>
  st.phase === "move" ? moveScreen(st) : st.phase === "challenge" ? challengeScreen(st) : feedbackScreen(st);

function stopDemo() {
  demoTimers.forEach(clearTimeout);
  demoTimers = [];
  demoPrev = null;
}
function showDemoFrame(f) {
  const box = document.querySelector(".demo-in");
  if (!box) return;
  box.innerHTML = demoBody(f.s);
  const cap = document.querySelector(".tt");
  if (cap) cap.textContent = f.text;
  say(f.text);
  const prev = demoPrev;
  demoPrev = f.s;
  if (motion && prev && prev.phase === "move" && f.s.phase === "move") {
    const size = 56;
    const dr = f.s.player[0] - prev.player[0];
    const dc = f.s.player[1] - prev.player[1];
    animate(".demo .grid", { x: [dc * size, 0], y: [dr * size, 0], duration: 450, ease: "outCubic" });
    animate(".demo .tok", { x: [-dc * size, 0], y: [-dr * size, 0], scale: [1, 1.3, 1], duration: 450, ease: "outCubic" });
  }
}
function startDemo() {
  stopDemo();
  demoDone = false;
  const box = document.querySelector(".demo-step");
  if (box) box.classList.add("wait"); // "A jugar" stays hidden until the demo ends
  let t = 0;
  DEMO.forEach((f, idx) => {
    if (idx === DEMO.length - 1)
      demoTimers.push(
        setTimeout(() => {
          demoDone = true;
          if (!box) return;
          box.classList.remove("wait");
          if (motion) animate(box, { opacity: [0, 1], y: [20, 0], duration: 500, ease: "outBack" });
        }, t + 1800),
      );
    demoTimers.push(setTimeout(() => showDemoFrame(f), t));
    if (f.press)
      demoTimers.push(
        setTimeout(() => {
          const el = document.querySelector(".demo-in " + f.press);
          if (el) el.classList.add("press");
        }, t + f.wait - 1300),
      );
    t += f.wait;
  });
}

function startTutorial() {
  tutorialStep = 0;
  infoOpen = false;
  render();
}
function tutorialNext() {
  if (TUTORIAL[tutorialStep].demo && !demoDone) return; // wait for the demo to finish
  if (tutorialStep >= TUTORIAL.length - 1) return endTutorial();
  tutorialStep++;
  render();
}
function tutorialBack() {
  if (tutorialStep > 0) {
    tutorialStep--;
    render();
  }
}
function endTutorial() {
  stopDemo();
  localStorage.setItem("tutorialDone", "1");
  tutorialStep = null;
  const n = pendingLevel;
  pendingLevel = null;
  if (n) newGame(n);
  else render();
}

// ---------- Keyboard ----------
document.addEventListener("keydown", (e) => {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target.matches && e.target.matches("select, input")) return;
  const k = e.key;
  const yes = k === "Enter" || k === " ";
  let handled = true;
  if (tutorialStep !== null) {
    if (k === "ArrowRight" || yes) tutorialNext();
    else if (k === "ArrowLeft") tutorialBack();
    else if (k === "Escape") endTutorial();
    else handled = false;
  } else if (!state) {
    if (pendingLoad) {
      if (k === "Escape") cancelLoad();
      else handled = false;
    } else if (["1", "2", "3"].includes(k)) newGame(+k);
    else handled = false;
  } else if (state.phase === "move") {
    const name = { ArrowLeft: "left", ArrowUp: "forward", ArrowRight: "right" }[k];
    if (name && state.legal.includes(name)) call(`move/${name}`);
    else if (!name) handled = false;
  } else if (state.phase === "challenge") {
    const opts = state.challenge.options;
    const free = opts.filter((n) => !state.tried.includes(n));
    if (/^\d$/.test(k) && free.includes(+k)) call(`answer/${k}`);
    else if (k.startsWith("Arrow") && free.length) {
      const dir = k === "ArrowLeft" || k === "ArrowUp" ? -1 : 1;
      do optSel = (optSel + dir + opts.length) % opts.length;
      while (state.tried.includes(opts[optSel]));
      app.querySelectorAll(".opt").forEach((el, i) => el.classList.toggle("kb", i === optSel));
    } else if (yes && free.length) call(`answer/${opts[optSel]}`);
    else handled = false;
  } else if (state.phase === "feedback") {
    if (yes || k === "ArrowRight") call("next");
    else handled = false;
  } else if (state.phase === "over") {
    if (yes) newGame();
    else handled = false;
  }
  if (handled) e.preventDefault();
});

// ---------- Speak a button's name on hover (mouse devices only) ----------
const canHover = matchMedia("(hover: hover)");
app.addEventListener("mouseover", (e) => {
  if (!canHover.matches) return;
  const el = e.target.closest("a, button");
  if (!el || el.contains(e.relatedTarget)) return; // still inside the same button
  const name = el.getAttribute("aria-label") || el.textContent.trim();
  if (name) say(name);
});

function loadingScreen() {
  return `<div class="band"></div>
    <div class="center grow"><div class="disc">${pic("boost", "Persona corriendo", 170)}</div>
      <div class="loading" role="status"><span class="spinner"></span><span id="loadmsg">${loadMsg}</span></div></div>
    <div class="menu"><a class="btn sm alt" onclick="cancelLoad()">Volver al menú</a></div>`;
}
function cancelLoad() {
  pendingLoad = false;
  render();
}

function toMenu() {
  state = null;
  infoOpen = false;
  resetMotion();
  render();
}

// Entering a game: the card and the valley background slide in from the right.
function slideIntoGame() {
  if (!motion) return;
  if (window.slideBackground) slideBackground();
  animate(app, {
    x: [innerWidth, 0],
    duration: 800,
    ease: "outCubic",
    // a lingering transform would break the position:fixed buttons inside
    onComplete: () => (app.style.transform = ""),
  });
}

wide.onchange = () => render(false);
loadVoices();
render();