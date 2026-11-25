// Runs Pyodide and the Python game logic off the main thread,
// so training the tutor never freezes the menu, animations or tutorial.
importScripts("https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.js");

const FILES = [
  "backend/board.py",
  "backend/challenge.py",
  "backend/game.py",
  "backend/api.py",
  "ia_models/qlearning.py",
  "ia_models/search.py",
];
let api = null;

async function init() {
  postMessage({ type: "msg", text: "Cargando Python..." });
  const [pyodide, texts] = await Promise.all([
    loadPyodide(),
    Promise.all(FILES.map((f) => fetch(`py/${f}`).then((r) => r.text()))),
  ]);
  postMessage({ type: "msg", text: "Cargando archivos…" });
  FILES.forEach((file, i) => {
    pyodide.FS.mkdirTree(`/app/${file.split("/")[0]}`);
    pyodide.FS.writeFile(`/app/${file}`, texts[i]);
  });
  pyodide.runPython("import sys; sys.path.insert(0, '/app')");
  postMessage({ type: "msg", text: "Entrenando al tutor…" });
  api = pyodide.pyimport("backend.api"); // heavy: trains the tutor
  postMessage({ type: "ready" });
}

const ready = init().catch((e) => postMessage({ type: "error", text: String(e) }));

onmessage = async ({ data: { id, kind, arg, solo } }) => {
  await ready;
  try {
    if (!api) throw new Error("Python no disponible");
    const json =
      kind === "new"
        ? api.new_game(+arg, solo)
        : kind === "move"
          ? api.move(arg)
          : kind === "answer"
            ? api.answer(+arg)
            : api.next_step();
    postMessage({ type: "result", id, json });
  } catch (e) {
    postMessage({ type: "result", id, error: String(e) });
  }
};
